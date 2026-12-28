import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { isHistorySection, type HistorySection } from "./client-history-sections.pure";

/** Mijoz qatoridagi bitta voqea: shu mijozga tegishli bitta saqlash (batch). */
export type HistoryEvent = {
  batch_id: string;
  created_at: string;
  source: string;
  actor_user_id: number | null;
  sections: HistorySection[];
  rows: number;
  restorable_rows: number;
  /** Paketdagi mijozlar soni (guruh obrabotkasida > 1). */
  client_count: number;
};

/** Ro'yxatning «по клиентам» qatori: bitta mijoz, davrdagi barcha o'zgarishlari bilan. */
export type HistoryClientItem = {
  client_id: number;
  client_name: string | null;
  last_at: string;
  sections: HistorySection[];
  rows: number;
  restorable_rows: number;
  events: HistoryEvent[];
  /** `events` dan tashqari qolgan voqealar soni. */
  more_events: number;
};

const MAX_EVENTS = 20;

type RawClient = {
  client_id: number;
  client_name: string | null;
  sections: string[];
  rows: number;
  restorable_rows: number;
  event_count: number;
  events: HistoryEvent[];
};

/** Davrdagi o'zgargan mijozlar — har biri bitta qatorda, oxirgi o'zgarish bo'yicha tartibda. */
export async function listClientItems(
  tenantId: number,
  where: Prisma.Sql,
  limit: number,
  offset: number
): Promise<HistoryClientItem[]> {
  const raw = await prisma.$queryRaw<RawClient[]>(Prisma.sql`
    WITH b AS (
      SELECT h.client_id, h.batch_id,
        MAX(h.id) AS max_id,
        MAX(h.created_at) AS created_at,
        MIN(h.source) AS source,
        MIN(h.actor_user_id) AS actor_user_id,
        array_agg(DISTINCT h.section) AS sections,
        COUNT(*)::int AS rows,
        COUNT(*) FILTER (WHERE NOT h.approximate AND h.before IS NOT NULL)::int AS restorable_rows
      FROM client_assignment_history h
      WHERE ${where}
      GROUP BY h.client_id, h.batch_id
    ),
    page AS (
      SELECT client_id, MAX(max_id) AS max_id
      FROM b
      GROUP BY client_id
      ORDER BY MAX(max_id) DESC
      LIMIT ${limit} OFFSET ${offset}
    ),
    paged AS (
      SELECT b.*, ROW_NUMBER() OVER (PARTITION BY b.client_id ORDER BY b.max_id DESC) AS rn
      FROM b JOIN page p ON p.client_id = b.client_id
    ),
    bc AS (
      SELECT b.batch_id, COUNT(DISTINCT b.client_id)::int AS client_count
      FROM b
      WHERE b.batch_id IN (SELECT batch_id FROM paged WHERE rn <= ${MAX_EVENTS})
      GROUP BY b.batch_id
    )
    SELECT p.client_id, c.name AS client_name,
      (SELECT array_agg(DISTINCT s) FROM paged px, unnest(px.sections) s
        WHERE px.client_id = p.client_id) AS sections,
      SUM(x.rows)::int AS rows,
      SUM(x.restorable_rows)::int AS restorable_rows,
      COUNT(*)::int AS event_count,
      json_agg(json_build_object(
        'batch_id', x.batch_id,
        'created_at', to_char(x.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'source', x.source,
        'actor_user_id', x.actor_user_id,
        'sections', x.sections,
        'rows', x.rows,
        'restorable_rows', x.restorable_rows,
        'client_count', bc.client_count
      ) ORDER BY x.max_id DESC) FILTER (WHERE x.rn <= ${MAX_EVENTS}) AS events
    FROM page p
    JOIN paged x ON x.client_id = p.client_id
    LEFT JOIN bc ON bc.batch_id = x.batch_id
    LEFT JOIN clients c ON c.id = p.client_id AND c.tenant_id = ${tenantId}
    GROUP BY p.client_id, p.max_id, c.name
    ORDER BY p.max_id DESC`);

  return raw.map((r) => {
    const events = (r.events ?? []).map((e) => ({
      ...e,
      sections: e.sections.filter(isHistorySection)
    }));
    return {
      client_id: r.client_id,
      client_name: r.client_name,
      last_at: events[0]?.created_at ?? "",
      sections: (r.sections ?? []).filter(isHistorySection),
      rows: r.rows,
      restorable_rows: r.restorable_rows,
      events,
      more_events: Math.max(0, r.event_count - events.length)
    };
  });
}
