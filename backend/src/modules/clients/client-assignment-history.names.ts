import { prisma } from "../../config/database";
import type { HistorySection } from "./client-history-sections.pure";

type StateRow = { section: HistorySection; before: unknown | null; after: unknown };

type IdSets = {
  users: Set<number>;
  tags: Set<number>;
  warehouses: Set<number>;
  cashDesks: Set<number>;
};

function collectIds(rows: readonly StateRow[], extraUserIds: Iterable<number>): IdSets {
  const ids: IdSets = {
    users: new Set(extraUserIds),
    tags: new Set(),
    warehouses: new Set(),
    cashDesks: new Set()
  };
  for (const r of rows) {
    for (const state of [r.before, r.after]) {
      if (state == null) continue;
      if (r.section === "team" && Array.isArray(state)) {
        for (const s of state as Array<{
          agent_id?: number | null;
          expeditor_user_id?: number | null;
        }>) {
          if (s.agent_id) ids.users.add(s.agent_id);
          if (s.expeditor_user_id) ids.users.add(s.expeditor_user_id);
        }
      } else if (r.section === "tags" && Array.isArray(state)) {
        for (const id of state) if (typeof id === "number") ids.tags.add(id);
      } else if (r.section === "sklad_kassa" && typeof state === "object") {
        const o = state as Record<string, unknown>;
        if (typeof o.warehouse_id === "number") ids.warehouses.add(o.warehouse_id);
        if (typeof o.cash_desk_id === "number") ids.cashDesks.add(o.cash_desk_id);
      }
    }
  }
  return ids;
}

/**
 * Ichki id'larni (xodim, teg, ombor, kassa) inson o'qiydigan nomga o'giradi.
 * Kalitlar: `user:ID`, `tag:ID`, `warehouse:ID`, `cash_desk:ID`.
 */
export async function namesFor(
  tenantId: number,
  rows: readonly StateRow[],
  extraUserIds: Iterable<number> = []
): Promise<Record<string, string>> {
  const ids = collectIds(rows, extraUserIds);
  const [users, tags, warehouses, cashDesks] = await Promise.all([
    ids.users.size
      ? prisma.user.findMany({
          where: { tenant_id: tenantId, id: { in: [...ids.users] } },
          select: { id: true, name: true }
        })
      : [],
    ids.tags.size
      ? prisma.clientTag.findMany({
          where: { tenant_id: tenantId, id: { in: [...ids.tags] } },
          select: { id: true, name: true }
        })
      : [],
    ids.warehouses.size
      ? prisma.warehouse.findMany({
          where: { tenant_id: tenantId, id: { in: [...ids.warehouses] } },
          select: { id: true, name: true }
        })
      : [],
    ids.cashDesks.size
      ? prisma.cashDesk.findMany({
          where: { tenant_id: tenantId, id: { in: [...ids.cashDesks] } },
          select: { id: true, name: true }
        })
      : []
  ]);
  const out: Record<string, string> = {};
  for (const u of users) out[`user:${u.id}`] = u.name ?? "";
  for (const t of tags) out[`tag:${t.id}`] = t.name;
  for (const w of warehouses) out[`warehouse:${w.id}`] = w.name;
  for (const c of cashDesks) out[`cash_desk:${c.id}`] = c.name;
  return out;
}
