import { Prisma } from "@prisma/client";
import { VISIT_WEEKDAY_RU_ABBREV } from "../clients/clients.visit-weekdays";

/** Tashrif kunlari (1..7) → «Пн,Вт,…» (CS2 / CS3 umumiy). */
export function formatWeekdays(raw: unknown): string {
  const arr = Array.isArray(raw) ? raw : [];
  const days = arr
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 7)
    .sort((a, b) => a - b);
  return days.map((d) => VISIT_WEEKDAY_RU_ABBREV[d] ?? String(d)).join(",");
}

/** CS2 ro‘yxat uchun qo‘shimcha ustunlar: SQL qatori (raw). */
export type ClientSalesListEnrichRow = {
  is_active: boolean | null;
  supervisor_name: string | null;
  visit_weekdays: unknown;
  last_order_at: Date | null;
};

export type ClientSalesListEnrichment = {
  is_active: boolean;
  supervisor_name: string;
  visit_days: string;
  last_purchase_at: string | null;
};

export function mapClientSalesListEnrichment(r: ClientSalesListEnrichRow): ClientSalesListEnrichment {
  return {
    is_active: r.is_active === true,
    supervisor_name: r.supervisor_name?.trim() || "—",
    visit_days: formatWeekdays(r.visit_weekdays),
    last_purchase_at: r.last_order_at ? r.last_order_at.toISOString().slice(0, 10) : null
  };
}

/** `days_agg` CTE (CS3 bilan bir xil): mijoz bo‘yicha tashrif kunlari. */
export function visitDaysAggCteSql(tenantId: number) {
  return Prisma.sql`days_agg AS (
      SELECT
        caa.client_id,
        (
          SELECT COALESCE(jsonb_agg(DISTINCT d.ord), '[]'::jsonb)
          FROM client_agent_assignments caa2
          CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(caa2.visit_weekdays::jsonb, '[]'::jsonb)) AS el(val)
          CROSS JOIN LATERAL (SELECT NULLIF(el.val, '')::int AS ord) d
          WHERE caa2.client_id = caa.client_id
            AND caa2.tenant_id = ${tenantId}
            AND d.ord BETWEEN 1 AND 7
        ) AS visit_weekdays
      FROM client_agent_assignments caa
      WHERE caa.tenant_id = ${tenantId}
      GROUP BY caa.client_id
    )`;
}

/** `last_orders` CTE (CS3 bilan bir xil): bekor qilinmagan oxirgi buyurtma. */
export function lastOrdersCteSql(tenantId: number) {
  return Prisma.sql`last_orders AS (
      SELECT o.client_id, MAX(o.created_at) AS last_order_at
      FROM orders o
      JOIN clients c ON c.id = o.client_id
      WHERE o.tenant_id = ${tenantId}
        AND o.status <> 'cancelled'
        AND c.merged_into_client_id IS NULL
      GROUP BY o.client_id
    )`;
}
