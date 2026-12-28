import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendTenantAuditEvent, AuditEntityType } from "../../lib/tenant-audit";
import { buildScopedAgentDirectoryWhereForActor } from "../access/access-agent-scope";
import { isSupervisorRole } from "../access/access-supervisor-display";
import {
  computeAgentConsignmentOutstanding,
  listConsignmentAgents,
  parseYearMonth,
  utcMonthStart
} from "./consignment.service";
import {
  proposeLimitFromPlan,
  proposeLimitFromSnapshot,
  type LimitRound
} from "./consignment-limits.pure";
import { notifyConsignmentChanges, snapshotAgentConsignment } from "./consignment.notify";
import {
  resolveConsignmentSlotPatchTarget,
  writeConsignmentToSlotAndOccupant,
  type ConsignmentSlotPatchTarget
} from "./consignment-slot-patch";
import { consignmentWorkplaceSupervisorId } from "./consignment-slot-list.pure";

type Actor = { userId: number | null; role: string };

export class ConsignmentLimitError extends Error {
  constructor(
    public code: string,
    public extra: Record<string, string> = {}
  ) {
    super(code);
  }
}

type SlotLimitTarget = ConsignmentSlotPatchTarget & {
  supervisor_user_id: number | null;
  limit: Prisma.Decimal | null;
  ignore: boolean;
};

async function loadSlotLimitTarget(
  tenantId: number,
  input: { slot_id?: number; user_id?: number },
  actor: Actor
): Promise<SlotLimitTarget> {
  let target: ConsignmentSlotPatchTarget;
  try {
    target = await resolveConsignmentSlotPatchTarget(tenantId, input);
  } catch {
    throw new ConsignmentLimitError("AGENT_OUT_OF_SCOPE");
  }
  const scope = await buildScopedAgentDirectoryWhereForActor(tenantId, actor);
  if (scope) {
    if (target.userId == null) throw new ConsignmentLimitError("AGENT_OUT_OF_SCOPE");
    const allowed = await prisma.user.findFirst({
      where: { tenant_id: tenantId, id: target.userId, AND: [scope] },
      select: { id: true }
    });
    if (!allowed) throw new ConsignmentLimitError("AGENT_OUT_OF_SCOPE");
  }
  const slot = await prisma.workSlot.findFirst({
    where: { id: target.slotId, tenant_id: tenantId },
    select: {
      supervisor_user_id: true,
      supervisor: { select: { role: true } },
      consignment_limit_amount: true,
      consignment_ignore_previous_months_debt: true,
      user_links: {
        where: { ended_at: null },
        take: 1,
        select: {
          user: {
            select: {
              supervisor_user_id: true,
              supervisor: { select: { role: true } }
            }
          }
        }
      }
    }
  });
  if (!slot) throw new ConsignmentLimitError("AGENT_OUT_OF_SCOPE");
  const occupant = slot.user_links[0]?.user ?? null;
  const occupantSupervisorId =
    occupant && isSupervisorRole(occupant.supervisor?.role) ? occupant.supervisor_user_id : null;
  const slotSupervisorId = isSupervisorRole(slot.supervisor?.role) ? slot.supervisor_user_id : null;
  return {
    ...target,
    supervisor_user_id: consignmentWorkplaceSupervisorId(occupantSupervisorId, slotSupervisorId),
    limit: slot.consignment_limit_amount,
    ignore: slot.consignment_ignore_previous_months_debt
  };
}

async function setSlotLimit(
  tx: Prisma.TransactionClient,
  tenantId: number,
  target: ConsignmentSlotPatchTarget,
  limit: Prisma.Decimal,
  now: Date
) {
  await writeConsignmentToSlotAndOccupant(tx, tenantId, target, {
    consignment_limit_amount: limit,
    consignment_updated_at: now
  });
}

export type TransferInput = {
  from_user_id?: number;
  to_user_id?: number;
  from_slot_id?: number;
  to_slot_id?: number;
  amount: string;
};

export async function transferConsignmentLimit(
  tenantId: number,
  input: TransferInput,
  actor: Actor
) {
  const amount = new Prisma.Decimal(input.amount);
  if (!amount.isFinite() || amount.lte(0)) throw new ConsignmentLimitError("BAD_AMOUNT");
  const from = await loadSlotLimitTarget(
    tenantId,
    { slot_id: input.from_slot_id, user_id: input.from_user_id },
    actor
  );
  const to = await loadSlotLimitTarget(
    tenantId,
    { slot_id: input.to_slot_id, user_id: input.to_user_id },
    actor
  );
  if (from.slotId === to.slotId) throw new ConsignmentLimitError("SAME_AGENT");
  if (from.supervisor_user_id !== to.supervisor_user_id)
    throw new ConsignmentLimitError("DIFFERENT_SUPERVISOR");

  const { year, month } = parseYearMonth(undefined);
  const monthStartsAt = utcMonthStart(year, month);
  const now = new Date();
  const occupantIds = [from.userId, to.userId].filter((id): id is number => id != null);
  const before = await snapshotAgentConsignment(tenantId, occupantIds);
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM work_slots WHERE id IN (${from.slotId}, ${to.slotId}) FOR UPDATE`;
    const fresh = await tx.workSlot.findMany({
      where: { id: { in: [from.slotId, to.slotId] } },
      select: {
        id: true,
        consignment_limit_amount: true,
        consignment_ignore_previous_months_debt: true
      }
    });
    const f = fresh.find((s) => s.id === from.slotId)!;
    const t = fresh.find((s) => s.id === to.slotId)!;
    if (f.consignment_limit_amount == null) throw new ConsignmentLimitError("SOURCE_NO_LIMIT");
    const outstanding =
      from.userId == null
        ? new Prisma.Decimal(0)
        : await computeAgentConsignmentOutstanding(tx, tenantId, from.userId, {
            ignorePreviousMonthsDebt: f.consignment_ignore_previous_months_debt,
            monthStartsAt
          });
    const free = f.consignment_limit_amount.sub(outstanding);
    const available = free.gt(0) ? free : new Prisma.Decimal(0);
    if (amount.gt(available)) {
      throw new ConsignmentLimitError("AMOUNT_EXCEEDS_AVAILABLE", { max: available.toString() });
    }
    const fromAfter = f.consignment_limit_amount.sub(amount);
    const toBefore = t.consignment_limit_amount ?? new Prisma.Decimal(0);
    const toAfter = toBefore.add(amount);
    await setSlotLimit(tx, tenantId, from, fromAfter, now);
    await setSlotLimit(tx, tenantId, to, toAfter, now);
    return {
      from: {
        slot_id: from.slotId,
        user_id: from.userId,
        limit_before: f.consignment_limit_amount.toString(),
        limit_after: fromAfter.toString()
      },
      to: {
        slot_id: to.slotId,
        user_id: to.userId,
        limit_before: t.consignment_limit_amount?.toString() ?? null,
        limit_after: toAfter.toString()
      },
      amount: amount.toString()
    };
  });

  await appendTenantAuditEvent({
    tenantId,
    actorUserId: actor.userId,
    entityType: AuditEntityType.user,
    entityId: from.userId ?? 0,
    action: "consignment.limit.transfer",
    payload: result
  });
  void notifyConsignmentChanges(tenantId, before, actor.userId);
  return result;
}

export type ProposalQuery = {
  source: "month" | "plan";
  year_month: string;
  percent?: number;
  round?: LimitRound;
  trade_direction_id: number;
  supervisor_user_id?: number;
  agents_without_supervisor?: boolean;
};

export type ProposalRow = {
  slot_id: number;
  user_id: number;
  code: string | null;
  name: string;
  supervisor_name: string | null;
  consignment: boolean;
  current_limit: string | null;
  outstanding: string;
  basis: string | null;
  proposed_limit: string | null;
};

export async function buildConsignmentLimitProposal(
  tenantId: number,
  q: ProposalQuery,
  actor: Actor
): Promise<ProposalRow[]> {
  const { data: agents } = await listConsignmentAgents(
    tenantId,
    {
      trade_direction_id: q.trade_direction_id,
      supervisor_user_id: q.supervisor_user_id,
      agents_without_supervisor: q.agents_without_supervisor
    },
    actor
  );
  if (agents.length === 0) return [];
  const ids = agents.map((a) => a.user_id).filter((id): id is number => id != null && id > 0);
  const { year, month } = parseYearMonth(q.year_month);
  const basisById = new Map<number, Prisma.Decimal | null>();

  if (ids.length > 0 && q.source === "month") {
    const snaps = await prisma.consignmentLimitMonthly.findMany({
      where: {
        tenant_id: tenantId,
        user_id: { in: ids },
        OR: [{ year: { lt: year } }, { year, month: { lte: month } }]
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      select: { user_id: true, limit_amount: true }
    });
    for (const s of snaps) if (!basisById.has(s.user_id)) basisById.set(s.user_id, s.limit_amount);
  } else if (ids.length > 0) {
    const sums = await prisma.salesKpiPlanTarget.groupBy({
      by: ["user_id"],
      where: {
        tenant_id: tenantId,
        user_id: { in: ids },
        plan: { year, month, trade_direction_id: q.trade_direction_id }
      },
      _sum: { cost: true }
    });
    for (const s of sums) basisById.set(s.user_id, s._sum.cost ?? new Prisma.Decimal(0));
  }

  return agents.map((a) => {
    const snapshot = a.user_id != null ? basisById.get(a.user_id) : undefined;
    const basis =
      snapshot ??
      (q.source === "month" && a.consignment_limit_amount != null
        ? new Prisma.Decimal(a.consignment_limit_amount)
        : undefined);
    const proposed =
      q.source === "month"
        ? proposeLimitFromSnapshot(basis ?? null)
        : proposeLimitFromPlan(basis ?? null, q.percent ?? 0, q.round ?? 1);
    return {
      slot_id: a.slot_id,
      user_id: a.user_id ?? 0,
      code: a.work_slot_code ?? a.code,
      name: a.name,
      supervisor_name: a.supervisor_name,
      consignment: a.consignment,
      current_limit: a.consignment_limit_amount,
      outstanding: a.outstanding_debt,
      basis: basis != null ? basis.toString() : null,
      proposed_limit: proposed
    };
  });
}

export async function applyConsignmentLimits(
  tenantId: number,
  rows: Array<{ slot_id?: number; user_id?: number; limit_amount: string }>,
  actor: Actor,
  meta: Record<string, unknown>
) {
  const keys = rows.map((r) =>
    r.slot_id && r.slot_id > 0 ? `s:${r.slot_id}` : `u:${r.user_id ?? 0}`
  );
  if (new Set(keys).size !== keys.length) throw new ConsignmentLimitError("DUPLICATE_AGENT");
  const limits = rows.map((r) => ({ ...r, limit: new Prisma.Decimal(r.limit_amount) }));
  if (limits.some((r) => !r.limit.isFinite() || r.limit.lt(0)))
    throw new ConsignmentLimitError("BAD_AMOUNT");
  const targets: ConsignmentSlotPatchTarget[] = [];
  for (const r of limits) {
    targets.push(
      await loadSlotLimitTarget(tenantId, { slot_id: r.slot_id, user_id: r.user_id }, actor)
    );
  }
  const now = new Date();
  const occupantIds = targets.map((t) => t.userId).filter((id): id is number => id != null);
  const before = await snapshotAgentConsignment(tenantId, occupantIds);
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < limits.length; i++) {
      await setSlotLimit(tx, tenantId, targets[i]!, limits[i]!.limit, now);
    }
  });
  void notifyConsignmentChanges(tenantId, before, actor.userId);
  await appendTenantAuditEvent({
    tenantId,
    actorUserId: actor.userId,
    entityType: AuditEntityType.user,
    entityId: 0,
    action: "consignment.limit.apply",
    payload: {
      ...meta,
      slot_ids: targets.map((t) => t.slotId),
      user_ids: occupantIds,
      count: targets.length
    }
  });
  return { updated: targets.length };
}
