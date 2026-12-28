import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { searchTokens } from "../../lib/search-tokens";
import { isSupervisorRole, supervisorDisplayNameOrNull } from "../access/access-supervisor-display";
import { buildScopedAgentDirectoryWhereForActor } from "../access/access-agent-scope";
import type { ConsignmentAgentRow, ListConsignmentAgentsQuery } from "./consignment.service";
import { listAgentConsignmentMonthStatusForMonth } from "./consignment-month-status.repo";
import { tradeDirectionLegacyMatchVariants } from "./consignment-trade-direction";
import {
  consignmentWorkplaceDisplayName,
  consignmentWorkplaceMatchesDirection,
  consignmentWorkplaceSearchHaystack,
  consignmentWorkplaceSupervisorId
} from "./consignment-slot-list.pure";

function toFio(u: {
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  name: string;
}): string {
  const parts = [u.last_name, u.first_name, u.middle_name].filter((x) => x && x.trim().length > 0);
  return parts.length > 0 ? parts.join(" ") : u.name;
}

function haystackMatches(haystack: string, search: string): boolean {
  const tokens = searchTokens(search);
  if (tokens.length === 0) return true;
  const hay = haystack.toLowerCase();
  return tokens.every((t) => hay.includes(t.toLowerCase()));
}

export async function listConsignmentWorkplaceRows(
  tenantId: number,
  q: ListConsignmentAgentsQuery,
  actor: { userId: number | null; role: string } | undefined,
  monthStartsAt: Date,
  year: number,
  month: number
): Promise<ConsignmentAgentRow[]> {
  const closureRows = await listAgentConsignmentMonthStatusForMonth(tenantId, year, month);
  const closureByAgent = new Map(
    closureRows.map((r) => [
      r.agent_user_id,
      { period: r.period_closed_at, cleared: r.debt_cleared_at }
    ])
  );

  const slots = await prisma.workSlot.findMany({
    where: {
      tenant_id: tenantId,
      slot_type: "agent",
      is_active: true,
      deleted_at: null
    },
    include: {
      supervisor: { select: { id: true, name: true, role: true } },
      user_links: {
        where: { ended_at: null },
        take: 1,
        include: {
          user: {
            include: { supervisor: { select: { name: true, role: true } } }
          }
        }
      }
    },
    orderBy: [{ slot_code: "asc" }, { id: "asc" }]
  });

  const scopeWhere = await buildScopedAgentDirectoryWhereForActor(tenantId, actor);
  let scopedUserIds: Set<number> | null = null;
  if (scopeWhere) {
    const scoped = await prisma.user.findMany({
      where: { tenant_id: tenantId, AND: [scopeWhere] },
      select: { id: true }
    });
    scopedUserIds = new Set(scoped.map((u) => u.id));
  }

  const c = q.consignment ?? "all";
  const search = q.search?.trim() ?? "";
  let legacyVariants: string[] = [];
  if (q.trade_direction_id != null && q.trade_direction_id > 0) {
    const direction = await prisma.tradeDirection.findFirst({
      where: { id: q.trade_direction_id, tenant_id: tenantId },
      select: { name: true, code: true }
    });
    if (direction) legacyVariants = tradeDirectionLegacyMatchVariants(direction);
  }
  const { computeAgentConsignmentOutstanding } = await import("./consignment.service");
  const rows: ConsignmentAgentRow[] = [];

  for (const slot of slots) {
    const occupant = slot.user_links[0]?.user ?? null;
    if (occupant && occupant.role !== "agent") continue;
    if (scopedUserIds) {
      if (!occupant || !scopedUserIds.has(occupant.id)) continue;
    }
    if (
      q.trade_direction_id != null &&
      q.trade_direction_id > 0 &&
      !consignmentWorkplaceMatchesDirection(
        slot.direction_id,
        occupant?.trade_direction_id ?? null,
        q.trade_direction_id,
        occupant?.trade_direction ?? null,
        legacyVariants
      )
    ) {
      continue;
    }
    if (c === "yes" && !slot.consignment) continue;
    if (c === "no" && slot.consignment) continue;

    const occupantSupervisorId =
      occupant && isSupervisorRole(occupant.supervisor?.role) ? occupant.supervisor_user_id : null;
    const slotSupervisorId = isSupervisorRole(slot.supervisor?.role)
      ? slot.supervisor_user_id
      : null;
    const supervisorId = consignmentWorkplaceSupervisorId(occupantSupervisorId, slotSupervisorId);
    if (q.agents_without_supervisor === true && supervisorId != null) continue;
    if (
      q.supervisor_user_id != null &&
      q.supervisor_user_id > 0 &&
      supervisorId !== q.supervisor_user_id
    ) {
      continue;
    }

    const occupantName = occupant ? toFio(occupant) : null;
    const name = consignmentWorkplaceDisplayName({
      occupantName,
      slotLabel: slot.label,
      slotCode: slot.slot_code
    });
    if (
      search &&
      !haystackMatches(
        consignmentWorkplaceSearchHaystack({
          slotCode: slot.slot_code,
          slotLabel: slot.label,
          occupantName,
          occupantCode: occupant?.code ?? null,
          occupantLogin: occupant?.login ?? null
        }),
        search
      )
    ) {
      continue;
    }

    const ignore = slot.consignment_ignore_previous_months_debt;
    const outstanding = occupant
      ? await computeAgentConsignmentOutstanding(prisma, tenantId, occupant.id, {
          ignorePreviousMonthsDebt: ignore,
          monthStartsAt
        })
      : new Prisma.Decimal(0);
    const limitAmt = slot.consignment_limit_amount;
    let remaining: string | null = null;
    if (limitAmt != null) {
      const rem = limitAmt.sub(outstanding);
      remaining = (rem.gt(0) ? rem : new Prisma.Decimal(0)).toString();
    }
    const closure = occupant ? closureByAgent.get(occupant.id) : undefined;
    const supervisorUser =
      occupantSupervisorId != null
        ? occupant?.supervisor
        : slotSupervisorId != null
          ? slot.supervisor
          : null;

    rows.push({
      id: occupant?.id ?? 0,
      slot_id: slot.id,
      user_id: occupant?.id ?? null,
      code: occupant?.code ?? null,
      work_slot_code: slot.slot_code,
      name,
      is_active: occupant?.is_active ?? false,
      consignment: slot.consignment,
      consignment_limit_amount: limitAmt?.toString() ?? null,
      consignment_ignore_previous_months_debt: ignore,
      consignment_updated_at:
        occupant?.consignment_updated_at?.toISOString() ?? slot.updated_at.toISOString(),
      consignment_period_closed_at: closure?.period?.toISOString() ?? null,
      consignment_debt_cleared_at: closure?.cleared?.toISOString() ?? null,
      consignment_close_day: slot.consignment_close_day,
      consignment_close_hour: slot.consignment_close_hour,
      consignment_close_minute: slot.consignment_close_minute,
      supervisor_user_id: supervisorId,
      supervisor_name: supervisorDisplayNameOrNull(supervisorUser),
      outstanding_debt: outstanding.toString(),
      remaining_limit: remaining
    });
  }

  return rows;
}
