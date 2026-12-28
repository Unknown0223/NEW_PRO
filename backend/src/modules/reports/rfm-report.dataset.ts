import type { ReportActor } from "./client-sales-4-report.service";
import { getRfmReport } from "./rfm-report.report";
import type { RfmReportFilters, RfmReportRow } from "./rfm-report.types";

export const RFM_DATASET_CAP = 5000;

export type RfmPivotFieldMeta = {
  id: string;
  label: string;
  dataType: "string" | "number" | "date";
};

/** Client grain — FlatReport / SalesDoc `/pivot/rfm`. */
export const RFM_PIVOT_FIELDS: RfmPivotFieldMeta[] = [
  { id: "client_id", label: "ИД КЛИЕНТА", dataType: "number" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "client_category", label: "КАТЕГОРИЯ", dataType: "string" },
  { id: "last_order_at", label: "ПОСЛ. ЗАКАЗ", dataType: "date" },
  { id: "last_order_days", label: "ДНЕЙ", dataType: "number" },
  { id: "order_count", label: "ЗАКАЗОВ", dataType: "number" },
  { id: "sales_sum", label: "СУММА", dataType: "number" },
  { id: "avg_check", label: "СР. ЧЕК", dataType: "number" },
  { id: "r_score", label: "R", dataType: "number" },
  { id: "f_score", label: "F", dataType: "number" },
  { id: "m_score", label: "M", dataType: "number" },
  { id: "rfm_label", label: "RFM", dataType: "string" }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function isoDate(v: string | null | undefined): string | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function rowToRecord(r: RfmReportRow): Record<string, unknown> {
  return {
    client_id: r.client_id,
    client_name: r.client_name,
    agent_name: r.agent_name,
    client_category: r.client_category,
    last_order_at: isoDate(r.last_order_at),
    last_order_days: r.last_order_days,
    order_count: r.order_count,
    sales_sum: num(r.sales_sum),
    avg_check: num(r.avg_check),
    r_score: r.r_score,
    f_score: r.f_score,
    m_score: r.m_score,
    rfm_label: r.rfm_label
  };
}

/** RFM clients for Virtual Pivot (reuses flat report SQL, cap 5000). */
export async function getRfmReportDataset(
  tenantId: number,
  f: RfmReportFilters,
  actor?: ReportActor
) {
  const capped: RfmReportFilters = {
    ...f,
    page: 1,
    limit: RFM_DATASET_CAP
  };
  const report = await getRfmReport(tenantId, capped, actor);
  const truncated = report.total > report.rows.length;
  return {
    fields: RFM_PIVOT_FIELDS,
    rows: report.rows.map(rowToRecord),
    total: report.total,
    truncated,
    period_from: report.period_from,
    period_to: report.period_to
  };
}