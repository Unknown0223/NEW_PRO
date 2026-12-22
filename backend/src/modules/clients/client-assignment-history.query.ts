import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import type { ScopedReportActor } from "../access/access-staff-scope";
import { buildClientAccessScopeWhereForActor } from "../access/access-client-scope.resolve";
import { namesFor } from "./client-assignment-history.names";
import type { AssignmentHistorySource } from "./client-assignment-history.pure";
import { listClientItems, type HistoryClientItem } from "./client-assignment-history.query-clients";
import type { HistorySection } from "./client-history-sections.pure";

export type HistoryFilter = {
  from: Date;
  to: Date;
  actor_user_id?: number;
  agent_id?: number;
  /** removed — agent olib tashlangan, added — qo'shilgan, any — ikkalasi (faqat `team` bo'limi) */
  change?: "removed" | "added" | "any";
  section?: HistorySection;
  source?: AssignmentHistorySource;
  /** Berilsa — mijozning vaqt chizig'i (qator rejimi). */
  client_id?: number;
  /** client — har bir mijoz bitta qatorda; batch — saqlash paketlari. */
  group?: "client" | "batch";
  q?: string;
  page: number;
  limit: number;
};

/** Ro'yxat birligi: bitta saqlash/paket (`batch_id`). Ommaviy paketda mijozlar alohida ko'rinmaydi. */
export type HistoryUnit = {
  batch_id: string;
  source: string;
  actor_user_id: number | null;
  actor_name: string | null;
  created_at: Date;
  client_count: number;
  /** Faqat bitta mijoz bo'lsa — uning id/nomi. */
  client_id: number | null;
  client_name: string | null;
  sections: HistorySection[];
  rows: number;
  restorable_rows: number;
  approximate: boolean;
  agents_removed: number;
};

export type HistoryRow = {
  id: number;
  client_id: number;
  client_name: string | null;
  batch_id: string;
  section: HistorySection;
  source: string;
  actor_user_id: number | null;
  actor_name: string | null;
  before: unknown | null;
  after: unknown;
  removed_agent_ids: number[];
  added_agent_ids: number[];
  approximate: boolean;
  restore_of_id: number | null;
  created_at: Date;
  /** Shu mijoz + bo'lim bo'yicha keyingi o'zgarishlar soni (tiklash ogohlantirishi uchun). */
  later_count: number;
  restorable: boolean;
};

export type HistorySummary = {
  changes: number;
  clients: number;
  actors: number;
  batches: number;
  agents_removed: number;
  restorable: number;
};

export type HistoryListResult = {
  mode: "clients" | "units" | "rows";
  total: number;
  clients: HistoryClientItem[];
  units: HistoryUnit[];
  rows: HistoryRow[];
  summary: HistorySummary;
  /** `user:ID`, `tag:ID`, `warehouse:ID`, `cash_desk:ID` → nom. */
  names: Record<string, string>;
  facets: { actors: Facet[]; agents: Facet[] };
};

type Facet = { id: number; name: string };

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

function whereSql(tenantId: number, f: HistoryFilter, visibleIds: number[] | null): Prisma.Sql {
  const parts: Prisma.Sql[] = [
    Prisma.sql`h.tenant_id = ${tenantId}`,
    Prisma.sql`h.created_at >= ${f.from}`,
    Prisma.sql`h.created_at < ${f.to}`
  ];
  if (visibleIds) parts.push(Prisma.sql`h.client_id = ANY(${visibleIds}::int[])`);
  if (f.client_id) parts.push(Prisma.sql`h.client_id = ${f.client_id}`);
  if (f.actor_user_id) parts.push(Prisma.sql`h.actor_user_id = ${f.actor_user_id}`);
  if (f.source) parts.push(Prisma.sql`h.source = ${f.source}`);
  if (f.section) parts.push(Prisma.sql`h.section = ${f.section}`);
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

type UnitRaw = Omit<HistoryUnit, "sections" | "client_id" | "client_name"> & {
  sections: string[];
  sample_client_id: number | null;
  sample_client_name: string | null;
  max_id: number;
};

type RowRaw = Omit<HistoryRow, "restorable" | "later_count"> & { later_count: number };

/** SQL qatoridan API qatori: `restorable` — tiklash uchun to'liq oldingi holat bormi. */
function normalizeRow(r: RowRaw): HistoryRow {
  return {
    ...r,
    later_count: Number(r.later_count),
    restorable: !r.approximate && r.before != null
  };
}

async function listUnits(where: Prisma.Sql, limit: number, offset: number): Promise<UnitRaw[]> {
  return prisma.$queryRaw<UnitRaw[]>(Prisma.sql`
    SELECT g.batch_id, g.created_at, g.source, g.actor_user_id, g.actor_name,
      g.client_count, g.sample_client_id, g.sections, g.rows, g.restorable_rows,
      g.approximate, g.agents_removed, g.max_id,
      sc.name AS sample_client_name
    FROM (
      SELECT h.batch_id,
        MAX(h.created_at) AS created_at,
        MIN(h.source) AS source,
        MIN(h.actor_user_id) AS actor_user_id,
        MIN(u.name) AS actor_name,
        COUNT(DISTINCT h.client_id)::int AS client_count,
        MIN(h.client_id) AS sample_client_id,
        array_agg(DISTINCT h.section) AS sections,
        COUNT(*)::int AS rows,
        COUNT(*) FILTER (WHERE NOT h.approximate AND h.before IS NOT NULL)::int AS restorable_rows,
        bool_or(h.approximate) AS approximate,
        COALESCE(SUM(cardinality(h.removed_agent_ids)), 0)::int AS agents_removed,
        MAX(h.id) AS max_id
      FROM client_assignment_history h
      LEFT JOIN users u ON u.id = h.actor_user_id
      WHERE ${where}
      GROUP BY h.batch_id
      ORDER BY MAX(h.id) DESC
      LIMIT ${limit} OFFSET ${offset}
    ) g
    LEFT JOIN clients sc ON sc.id = g.sample_client_id
    ORDER BY g.max_id DESC`);
}

async function listRows(where: Prisma.Sql, limit: number, offset: number): Promise<RowRaw[]> {
  return prisma.$queryRaw<RowRaw[]>(Prisma.sql`
    SELECT h.id, h.client_id, c.name AS client_name, h.batch_id, h.section, h.source,
      h.actor_user_id, u.name AS actor_name, h.before, h.after,
      h.removed_agent_ids, h.added_agent_ids, h.approximate, h.restore_of_id, h.created_at,
      COALESCE(lt.later_count, 0)::int AS later_count
    FROM client_assignment_history h
    LEFT JOIN clients c ON c.id = h.client_id
    LEFT JOIN users u ON u.id = h.actor_user_id
    LEFT JOIN LATERAL (
      SELECT COUNT(*) AS later_count
      FROM client_assignment_history h2
      WHERE h2.tenant_id = h.tenant_id AND h2.client_id = h.client_id
        AND h2.section = h.section AND h2.id > h.id
    ) lt ON true
    WHERE ${where}
    ORDER BY h.id DESC
    LIMIT ${limit} OFFSET ${offset}`);
}

async function summaryFor(where: Prisma.Sql): Promise<HistorySummary> {
  const [s] = await prisma.$queryRaw<HistorySummary[]>(Prisma.sql`
    SELECT COUNT(*)::int AS changes,
      COUNT(DISTINCT h.client_id)::int AS clients,
      COUNT(DISTINCT h.actor_user_id)::int AS actors,
      COUNT(DISTINCT h.batch_id)::int AS batches,
      COALESCE(SUM(cardinality(h.removed_agent_ids)), 0)::int AS agents_removed,
      COUNT(*) FILTER (WHERE NOT h.approximate AND h.before IS NOT NULL)::int AS restorable
    FROM client_assignment_history h
    WHERE ${where}`);
  return s ?? { changes: 0, clients: 0, actors: 0, batches: 0, agents_removed: 0, restorable: 0 };
}

/**
 * Ro'yxat: `client_id` berilsa — mijoz vaqt chizig'i (rows);
 * aks holda `group=batch` — saqlash paketlari (units), standart — mijozlar (clients).
 */
export async function listAssignmentHistory(
  tenantId: number,
  f: HistoryFilter,
  visibleIds: number[] | null
): Promise<HistoryListResult> {
  const where = whereSql(tenantId, f, visibleIds);
  const offset = (f.page - 1) * f.limit;
  const mode: HistoryListResult["mode"] =
    f.client_id != null ? "rows" : f.group === "batch" ? "units" : "clients";

  const [clients, units, rows, summary, facets] = await Promise.all([
    mode === "clients" ? listClientItems(tenantId, where, f.limit, offset) : Promise.resolve([]),
    mode === "units" ? listUnits(where, f.limit, offset) : Promise.resolve([] as UnitRaw[]),
    mode === "rows" ? listRows(where, f.limit, offset) : Promise.resolve([] as RowRaw[]),
    summaryFor(where),
    facetsFor(tenantId, f, visibleIds)
  ]);

  const normalized = rows.map(normalizeRow);
  const unitItems: HistoryUnit[] = units.map((u) => {
    const single = u.client_count === 1;
    return {
      batch_id: u.batch_id,
      source: u.source,
      actor_user_id: u.actor_user_id,
      actor_name: u.actor_name,
      created_at: u.created_at,
      client_count: u.client_count,
      client_id: single ? u.sample_client_id : null,
      client_name: single ? u.sample_client_name : null,
      sections: u.sections as HistorySection[],
      rows: u.rows,
      restorable_rows: u.restorable_rows,
      approximate: u.approximate,
      agents_removed: u.agents_removed
    };
  });

  const actorIds = clients.flatMap((c) =>
    c.events.map((e) => e.actor_user_id).filter((id): id is number => id != null)
  );
  const total =
    mode === "rows" ? summary.changes : mode === "units" ? summary.batches : summary.clients;

  return {
    mode,
    total,
    clients,
    units: unitItems,
    rows: normalized,
    summary,
    names: await namesFor(tenantId, normalized, actorIds),
    facets
  };
}

/** Filtr ro'yxatlari — faqat davr va doira bo'yicha (boshqa filtrlar toraytirmaydi). */
async function facetsFor(
  tenantId: number,
  f: HistoryFilter,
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
