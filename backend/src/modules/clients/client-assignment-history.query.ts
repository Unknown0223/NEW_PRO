import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import type { ScopedReportActor } from "../access/access-staff-scope";
import { buildClientAccessScopeWhereForActor } from "../access/access-client-scope.resolve";
import type { AssignmentSnapshotSlot } from "./client-assignment-history.pure";

export type AssignmentHistoryFilter = {
  from: Date;
  to: Date;
  actor_user_id?: number;
  agent_id?: number;
  /** removed — agent olib tashlangan, added — qo'shilgan, any — ikkalasi */
  change?: "removed" | "added" | "any";
  source?: string;
  batch_id?: string;
  q?: string;
  page: number;
  limit: number;
};

export type AssignmentHistoryItem = {
  id: number;
  client_id: number;
  client_name: string | null;
  batch_id: string;
  source: string;
  actor_user_id: number | null;
  actor_name: string | null;
  before: AssignmentSnapshotSlot[] | null;
  after: AssignmentSnapshotSlot[];
  removed_agent_ids: number[];
  added_agent_ids: number[];
  approximate: boolean;
  restore_of_id: number | null;
  has_later: boolean;
  created_at: Date;
};

export type AssignmentHistorySummary = {
  changes: number;
  clients: number;
  actors: number;
  batches: number;
  agents_removed: number;
  restorable: number;
};

/** null — admin, cheklovsiz; aks holda ko'rinadigan mijoz idlari. */
export async function visibleClientIdsForActor(
  tenantId: number,
  actor: ScopedReportActor
): Promise<number[] | null> {
  const accessWhere = await buildClientAccessScopeWhereForActor(tenantId, actor);
  if (accessWhere == null) return null;
  const rows = await prisma.client.findMany({
    where: { AND: [{ tenant_id: tenantId }, accessWhere] },
    select: { id: true }
  });
  return rows.map((r) => r.id);
}

function whereSql(
  tenantId: number,
  f: AssignmentHistoryFilter,
  visibleIds: number[] | null
): Prisma.Sql {
  const parts: Prisma.Sql[] = [
    Prisma.sql`h.tenant_id = ${tenantId}`,
    Prisma.sql`h.created_at >= ${f.from}`,
    Prisma.sql`h.created_at < ${f.to}`
  ];
  if (visibleIds) parts.push(Prisma.sql`h.client_id = ANY(${visibleIds}::int[])`);
  if (f.actor_user_id) parts.push(Prisma.sql`h.actor_user_id = ${f.actor_user_id}`);
  if (f.source) parts.push(Prisma.sql`h.source = ${f.source}`);
  if (f.batch_id) parts.push(Prisma.sql`h.batch_id = ${f.batch_id}`);
  const change = f.change ?? "any";
  if (f.agent_id) {
    const arr = [f.agent_id];
    if (change === "removed") parts.push(Prisma.sql`h.removed_agent_ids @> ${arr}::int[]`);
    else if (change === "added") parts.push(Prisma.sql`h.added_agent_ids @> ${arr}::int[]`);
    else
      parts.push(
        Prisma.sql`(h.removed_agent_ids @> ${arr}::int[] OR h.added_agent_ids @> ${arr}::int[])`
      );
  } else if (change === "removed") {
    parts.push(Prisma.sql`cardinality(h.removed_agent_ids) > 0`);
  } else if (change === "added") {
    parts.push(Prisma.sql`cardinality(h.added_agent_ids) > 0`);
  }
  const q = f.q?.trim();
  if (q) {
    parts.push(
      Prisma.sql`h.client_id IN (SELECT c.id FROM clients c WHERE c.tenant_id = ${tenantId} AND c.name ILIKE ${`%${q}%`})`
    );
  }
  return Prisma.join(parts, " AND ");
}

export async function listAssignmentHistory(
  tenantId: number,
  f: AssignmentHistoryFilter,
  visibleIds: number[] | null
): Promise<{
  items: AssignmentHistoryItem[];
  total: number;
  summary: AssignmentHistorySummary;
  staff_names: Record<number, string>;
  facets: { actors: Facet[]; agents: Facet[] };
}> {
  const where = whereSql(tenantId, f, visibleIds);
  const offset = (f.page - 1) * f.limit;
  const [items, sumRows] = await Promise.all([
    prisma.$queryRaw<AssignmentHistoryItem[]>(Prisma.sql`
      SELECT h.id, h.client_id, c.name AS client_name, h.batch_id, h.source, h.actor_user_id,
        u.name AS actor_name, h.before, h.after, h.removed_agent_ids, h.added_agent_ids,
        h.approximate, h.restore_of_id, h.created_at,
        EXISTS (SELECT 1 FROM client_assignment_history h2
                WHERE h2.tenant_id = h.tenant_id AND h2.client_id = h.client_id AND h2.id > h.id) AS has_later
      FROM client_assignment_history h
      LEFT JOIN clients c ON c.id = h.client_id
      LEFT JOIN users u ON u.id = h.actor_user_id
      WHERE ${where}
      ORDER BY h.id DESC
      LIMIT ${f.limit} OFFSET ${offset}`),
    prisma.$queryRaw<Array<Record<keyof AssignmentHistorySummary, bigint>>>(Prisma.sql`
      SELECT count(*) AS changes,
        count(DISTINCT h.client_id) AS clients,
        count(DISTINCT h.actor_user_id) AS actors,
        count(DISTINCT h.batch_id) AS batches,
        COALESCE(sum(cardinality(h.removed_agent_ids)), 0) AS agents_removed,
        count(*) FILTER (WHERE NOT h.approximate AND h.before IS NOT NULL) AS restorable
      FROM client_assignment_history h
      WHERE ${where}`)
  ]);
  const s = sumRows[0];
  const summary: AssignmentHistorySummary = {
    changes: Number(s?.changes ?? 0),
    clients: Number(s?.clients ?? 0),
    actors: Number(s?.actors ?? 0),
    batches: Number(s?.batches ?? 0),
    agents_removed: Number(s?.agents_removed ?? 0),
    restorable: Number(s?.restorable ?? 0)
  };
  return {
    items,
    total: summary.changes,
    summary,
    staff_names: await staffNamesFor(tenantId, items),
    facets: await facetsFor(tenantId, f, visibleIds)
  };
}

type Facet = { id: number; name: string };

/** Filtr ro'yxatlari — faqat davr va doira bo'yicha (boshqa filtrlar toraytirmaydi). */
async function facetsFor(
  tenantId: number,
  f: AssignmentHistoryFilter,
  visibleIds: number[] | null
): Promise<{ actors: Facet[]; agents: Facet[] }> {
  const where = whereSql(tenantId, { from: f.from, to: f.to, page: 1, limit: 1 }, visibleIds);
  const [actors, agents] = await Promise.all([
    prisma.$queryRaw<Facet[]>(Prisma.sql`
      SELECT DISTINCT u.id, COALESCE(u.name, '') AS name
      FROM client_assignment_history h JOIN users u ON u.id = h.actor_user_id
      WHERE ${where} ORDER BY name LIMIT 300`),
    prisma.$queryRaw<Facet[]>(Prisma.sql`
      SELECT DISTINCT u.id, COALESCE(u.name, '') AS name
      FROM client_assignment_history h
      CROSS JOIN LATERAL unnest(h.removed_agent_ids || h.added_agent_ids) AS a(agent_id)
      JOIN users u ON u.id = a.agent_id
      WHERE ${where} ORDER BY name LIMIT 500`)
  ]);
  return { actors, agents };
}

async function staffNamesFor(
  tenantId: number,
  items: AssignmentHistoryItem[]
): Promise<Record<number, string>> {
  const ids = new Set<number>();
  for (const it of items) {
    for (const s of [...(it.before ?? []), ...it.after]) {
      if (s.agent_id) ids.add(s.agent_id);
      if (s.expeditor_user_id) ids.add(s.expeditor_user_id);
    }
  }
  if (ids.size === 0) return {};
  const users = await prisma.user.findMany({
    where: { tenant_id: tenantId, id: { in: [...ids] } },
    select: { id: true, name: true }
  });
  return Object.fromEntries(users.map((u) => [u.id, u.name ?? ""]));
}
