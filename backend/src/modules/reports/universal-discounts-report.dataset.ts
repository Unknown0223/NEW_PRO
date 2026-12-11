import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { enrichScopedReportActor } from "../access/access-agent-scope";
import type { ReportActor } from "./client-sales-4-report.service";
import type { DiscountDetailReportFilters } from "./discount-detail-report.types";
import { buildDiscountDetailReportWhere } from "./discount-detail-report.report";
import { ORDER_STATUS_LABEL_RU } from "./expeditor-returns.helpers";

/** Pivot jadvalda status — faqat RU nom. */
export function universalDiscountsStatusLabel(status: string): string {
  return ORDER_STATUS_LABEL_RU[status] ?? status;
}

export const UNIVERSAL_DISCOUNTS_DATASET_CAP = 5000;

export type UniversalDiscountsPivotFieldMeta = {
  id: string;
  label: string;
  dataType: "string" | "number" | "date";
};

/** Starter columns — FlatReport / SalesDoc `/pivot/discount` (order discount grain). */
export const UNIVERSAL_DISCOUNTS_PIVOT_FIELDS: UniversalDiscountsPivotFieldMeta[] = [
  { id: "order_id", label: "ID ЗАКАЗА", dataType: "number" },
  { id: "order_date", label: "ДАТА", dataType: "date" },
  { id: "order_number", label: "№ ЗАКАЗА", dataType: "string" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "discount_sum", label: "СКИДКА", dataType: "number" },
  { id: "total_sum", label: "СУММА", dataType: "number" },
  { id: "status", label: "СТАТУС", dataType: "string" }
];

type RawRow = {
  order_id: number;
  order_date: Date;
  order_number: string;
  client_name: string;
  agent_name: string | null;
  discount_sum: Prisma.Decimal;
  total_sum: Prisma.Decimal;
  status: string;
  total_count: bigint;
};

function num(v: Prisma.Decimal | number | null | undefined): number {
  if (v == null) return 0;
  return Number(v);
}

/** Orders with discount_sum > 0 for Virtual Pivot (cap 5000). */
export async function getUniversalDiscountsReportDataset(
  tenantId: number,
  f: DiscountDetailReportFilters,
  actor?: ReportActor
) {
  const scopedActor = actor ? await enrichScopedReportActor(tenantId, actor) : undefined;
  const whereSql = buildDiscountDetailReportWhere(tenantId, f, scopedActor);
  const limit = UNIVERSAL_DISCOUNTS_DATASET_CAP;

  const rows = await prisma.$queryRaw<RawRow[]>`
    SELECT
      o.id AS order_id,
      o.created_at AS order_date,
      o.number AS order_number,
      c.name AS client_name,
      COALESCE(ag.name, '') AS agent_name,
      o.discount_sum,
      o.total_sum,
      o.status,
      COUNT(*) OVER()::bigint AS total_count
    FROM orders o
    JOIN clients c ON c.id = o.client_id
    LEFT JOIN users ag ON ag.id = COALESCE(o.agent_id, c.agent_id)
    WHERE ${whereSql}
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT ${limit}
  `;

  const total = rows.length ? Number(rows[0].total_count) : 0;
  const truncated = total > rows.length;

  return {
    fields: UNIVERSAL_DISCOUNTS_PIVOT_FIELDS,
    rows: rows.map((r) => ({
      order_id: Number(r.order_id),
      order_date: r.order_date ? new Date(r.order_date).toISOString().slice(0, 10) : null,
      order_number: r.order_number,
      client_name: r.client_name,
      agent_name: r.agent_name ?? "",
      discount_sum: num(r.discount_sum),
      total_sum: num(r.total_sum),
      status: universalDiscountsStatusLabel(String(r.status ?? ""))
    })),
    total,
    truncated
  };
}