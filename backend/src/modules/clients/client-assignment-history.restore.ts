import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { invalidateClientDetailCache } from "../../lib/redis-cache";
import { appendClientAuditLog } from "./clients.audit";
import { bulkClientPatchErrorMessage } from "./clients.list";
import { applySectionTarget, readSectionState } from "./client-assignment-history.apply";
import { newAssignmentBatchId } from "./client-assignment-history.record";
import {
  isHistorySection,
  planSectionRestore,
  sectionPermissions,
  type HistorySection,
  type SectionHistoryEntry,
  type SectionRestorePlan
} from "./client-history-sections.pure";

/**
 * Mijozlar bo'yicha: ro'yxatdagi filtrlar bilan bir xil yozuvlar tanlanadi —
 * foydalanuvchi ko'rmagan o'zgarishlar tanlovga kirmaydi.
 */
export type RestoreClientScope = {
  ids: number[];
  from: Date;
  to: Date;
  section?: HistorySection;
  actorUserId?: number;
  source?: string;
  agentId?: number;
  change?: "removed" | "added" | "any";
};

function agentChangeWhere(c: RestoreClientScope): Prisma.ClientAssignmentHistoryWhereInput | null {
  const change = c.change ?? "any";
  if (c.agentId != null) {
    const removed = { removed_agent_ids: { has: c.agentId } };
    const added = { added_agent_ids: { has: c.agentId } };
    if (change === "removed") return removed;
    if (change === "added") return added;
    return { OR: [removed, added] };
  }
  if (change === "removed") return { NOT: { removed_agent_ids: { isEmpty: true } } };
  if (change === "added") return { NOT: { added_agent_ids: { isEmpty: true } } };
  return null;
}

function clientScopeWhere(c: RestoreClientScope): Prisma.ClientAssignmentHistoryWhereInput {
  const agent = agentChangeWhere(c);
  return {
    client_id: { in: c.ids },
    created_at: { gte: c.from, lt: c.to },
    ...(c.section ? { section: c.section } : {}),
    ...(c.actorUserId != null ? { actor_user_id: c.actorUserId } : {}),
    ...(c.source ? { source: c.source } : {}),
    ...(agent ? { AND: [agent] } : {})
  };
}

export type RestoreScope = { ids: number[]; batchIds: string[]; clients?: RestoreClientScope };

export type RestoreStatus =
  | "ok"
  | "restored"
  | "noop"
  | "changed_since"
  | "approximate"
  | "forbidden"
  | "out_of_scope"
  | "error";

export type RestoreUnit = {
  client_id: number;
  client_name: string | null;
  section: HistorySection;
  status: RestoreStatus;
  message: string;
  /** Tiklash natijasida birga bekor bo'ladigan keyingi o'zgarishlar soni (shu mijoz + bo'lim). */
  later_count: number;
  row_count: number;
  from: unknown;
  to: unknown;
};

export type RestoreResult = {
  dry_run: boolean;
  batch_id: string | null;
  units: RestoreUnit[];
  summary: {
    total: number;
    ok: number;
    restored: number;
    skipped: number;
    by_status: Record<string, number>;
  };
};

const MAX_ROWS = 5000;

const MESSAGES: Record<RestoreStatus, string> = {
  ok: "Будет восстановлено",
  restored: "Восстановлено",
  noop: "Уже в прежнем состоянии",
  changed_since: "Изменено вне истории после этого — пропущено",
  approximate: "Точного прежнего состояния нет — пропущено",
  forbidden: "Нет права на этот раздел",
  out_of_scope: "Нет доступа к клиенту",
  error: "Ошибка"
};

function errorMessage(e: unknown): string {
  const ex = e as Error & { debtMessage?: string };
  if (ex?.message === "ASSIGNMENT_PERSON_HAS_DEBT" && ex.debtMessage?.trim())
    return ex.debtMessage.trim();
  return bulkClientPatchErrorMessage(e instanceof Error ? e.message : "UNKNOWN");
}

type Group = {
  clientId: number;
  section: HistorySection;
  entries: SectionHistoryEntry[];
  rowCount: number;
};
type Db = Prisma.TransactionClient | typeof prisma;

async function lockClient(tx: Prisma.TransactionClient, clientId: number): Promise<void> {
  await tx.$queryRaw(Prisma.sql`SELECT id FROM clients WHERE id = ${clientId} FOR UPDATE`);
}

/** Hozirgi holat, tarixdagi oxirgi holat va keyingi o'zgarishlar soni. */
async function evaluate(
  db: Db,
  tenantId: number,
  g: Group
): Promise<{ current: unknown; plan: SectionRestorePlan; laterCount: number }> {
  const firstId = g.entries[0]!.id;
  const selectedLater = g.entries.filter((e) => e.id > firstId).length;
  const [current, latest, total] = await Promise.all([
    readSectionState(db as Prisma.TransactionClient, g.clientId, g.section),
    db.clientAssignmentHistory.findFirst({
      where: { tenant_id: tenantId, client_id: g.clientId, section: g.section },
      orderBy: { id: "desc" },
      select: { after: true }
    }),
    db.clientAssignmentHistory.count({
      where: { tenant_id: tenantId, client_id: g.clientId, section: g.section, id: { gt: firstId } }
    })
  ]);
  const plan = planSectionRestore(g.section, g.entries, latest?.after ?? null, current);
  return { current, plan, laterCount: Math.max(0, total - selectedLater) };
}

function resolveStatus(plan: SectionRestorePlan, allowed: boolean): RestoreStatus {
  if (plan.status === "ok") return allowed ? "ok" : "forbidden";
  return plan.status;
}

/**
 * Tanlangan yozuvlarni (mijoz + bo'lim kesimida) tiklaydi.
 * `dryRun`: hech narsa yozilmaydi, faqat «было → стало» va natija ko'rsatiladi.
 * Har bir bo'lim alohida tranzaksiyada, mijoz qatori blokirovkasi bilan bajariladi.
 */
export async function restoreAssignmentHistory(args: {
  tenantId: number;
  scope: RestoreScope;
  visibleIds: number[] | null;
  canEdit: (key: string) => boolean;
  actorUserId: number | null;
  dryRun: boolean;
}): Promise<RestoreResult> {
  const { tenantId, scope, canEdit, actorUserId, dryRun } = args;
  const orConds: Prisma.ClientAssignmentHistoryWhereInput[] = [];
  if (scope.ids.length) orConds.push({ id: { in: scope.ids } });
  if (scope.batchIds.length) orConds.push({ batch_id: { in: scope.batchIds } });
  if (scope.clients?.ids.length) orConds.push(clientScopeWhere(scope.clients));
  const rows =
    orConds.length === 0
      ? []
      : await prisma.clientAssignmentHistory.findMany({
          where: { tenant_id: tenantId, OR: orConds },
          select: { id: true, client_id: true, section: true, before: true, approximate: true },
          orderBy: { id: "asc" },
          take: MAX_ROWS
        });

  const groups = new Map<string, Group>();
  for (const r of rows) {
    if (!isHistorySection(r.section)) continue;
    const key = `${r.client_id}:${r.section}`;
    const g = groups.get(key) ?? {
      clientId: r.client_id,
      section: r.section,
      entries: [],
      rowCount: 0
    };
    g.entries.push({ id: r.id, before: r.before, approximate: r.approximate });
    g.rowCount += 1;
    groups.set(key, g);
  }

  const clientIds = [...new Set([...groups.values()].map((g) => g.clientId))];
  const nameRows = clientIds.length
    ? await prisma.client.findMany({
        where: { tenant_id: tenantId, id: { in: clientIds } },
        select: { id: true, name: true }
      })
    : [];
  const names = new Map(nameRows.map((c) => [c.id, c.name]));
  const visible = args.visibleIds ? new Set(args.visibleIds) : null;
  const batchId = dryRun ? null : newAssignmentBatchId();

  const units: RestoreUnit[] = [];
  for (const g of groups.values()) {
    const base = {
      client_id: g.clientId,
      client_name: names.get(g.clientId) ?? null,
      section: g.section,
      row_count: g.rowCount,
      later_count: 0,
      from: null as unknown,
      to: null as unknown
    };
    if (visible && !visible.has(g.clientId)) {
      units.push({ ...base, status: "out_of_scope", message: MESSAGES.out_of_scope });
      continue;
    }
    units.push(await restoreUnit(tenantId, g, base, { canEdit, actorUserId, batchId, dryRun }));
  }

  const byStatus: Record<string, number> = {};
  for (const u of units) byStatus[u.status] = (byStatus[u.status] ?? 0) + 1;
  const restored = byStatus.restored ?? 0;
  const ok = (byStatus.ok ?? 0) + restored;
  return {
    dry_run: dryRun,
    batch_id: batchId,
    units,
    summary: { total: units.length, ok, restored, skipped: units.length - ok, by_status: byStatus }
  };
}

type UnitBase = Omit<RestoreUnit, "status" | "message">;

async function restoreUnit(
  tenantId: number,
  g: Group,
  base: UnitBase,
  ctx: {
    canEdit: (key: string) => boolean;
    actorUserId: number | null;
    batchId: string | null;
    dryRun: boolean;
  }
): Promise<RestoreUnit> {
  const firstId = g.entries[0]!.id;
  const done = (
    status: RestoreStatus,
    state: { current: unknown; target: unknown; laterCount: number }
  ): RestoreUnit => ({
    ...base,
    status,
    message: MESSAGES[status],
    from: state.current,
    to: state.target,
    later_count: state.laterCount
  });

  try {
    if (ctx.dryRun || !ctx.batchId) {
      const { current, plan, laterCount } = await evaluate(prisma, tenantId, g);
      const allowed = sectionPermissions(g.section, plan.target).some(ctx.canEdit);
      return done(resolveStatus(plan, allowed), { current, target: plan.target, laterCount });
    }

    const batchId = ctx.batchId;
    const outcome = await prisma.$transaction(async (tx) => {
      await lockClient(tx, g.clientId);
      const { current, plan, laterCount } = await evaluate(tx, tenantId, g);
      const allowed = sectionPermissions(g.section, plan.target).some(ctx.canEdit);
      const status = resolveStatus(plan, allowed);
      if (status === "ok") {
        await applySectionTarget(tx, {
          tenantId,
          clientId: g.clientId,
          section: g.section,
          current,
          target: plan.target,
          batchId,
          source: "restore",
          actorUserId: ctx.actorUserId,
          restoreOfId: firstId
        });
      }
      return { status, current, target: plan.target, laterCount };
    });

    if (outcome.status !== "ok") {
      return done(outcome.status, outcome);
    }
    await appendClientAuditLog(tenantId, g.clientId, ctx.actorUserId, "client.history_restore", {
      section: g.section,
      from: outcome.current,
      to: outcome.target,
      restore_of_id: firstId,
      batch_id: batchId
    });
    await invalidateClientDetailCache(tenantId, g.clientId);
    return done("restored", outcome);
  } catch (e) {
    return { ...base, status: "error", message: errorMessage(e) };
  }
}
