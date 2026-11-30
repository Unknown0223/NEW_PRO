import type { ReportActor } from "./client-sales-4-report.service";
import { getExpeditorVisitsReport } from "./expeditor-visits-report.report";
import type { ExpeditorVisitsReportFilters, ExpeditorVisitsReportRow } from "./expeditor-visits-report.types";

export const EXPEDITOR_VISITS_DATASET_CAP = 5000;

export type ExpeditorVisitsPivotFieldMeta = {
  id: string;
  label: string;
  dataType: "string" | "number" | "date";
};

/** Expeditor visit grain — SalesDoc `/pivot/expeditor`. */
export const EXPEDITOR_VISITS_PIVOT_FIELDS: ExpeditorVisitsPivotFieldMeta[] = [
  { id: "expeditor_id", label: "ИД ЭКСПЕДИТОРА", dataType: "number" },
  { id: "expeditor_name", label: "ДОСТАВЩИК", dataType: "string" },
  { id: "planned", label: "ПЛАНОВЫЙ ВИЗИТ", dataType: "number" },
  { id: "visited", label: "ПОСЕЩЕНО", dataType: "number" },
  { id: "no_visited", label: "НЕ ПОСЕЩЕНО", dataType: "number" },
  { id: "order_count", label: "ДОСТАВКА ФАКТОВ", dataType: "number" },
  { id: "defect_count", label: "ПОЛНЫЙ ВОЗВРАТ", dataType: "number" },
  { id: "payment_sum", label: "ОПЛАТА", dataType: "number" }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function rowToRecord(r: ExpeditorVisitsReportRow): Record<string, unknown> {
  return {
    expeditor_id: r.expeditor_id,
    expeditor_name: r.expeditor_name,
    planned: r.planned,
    visited: r.visited,
    no_visited: r.no_visited,
    order_count: r.order_count,
    defect_count: r.defect_count,
    payment_sum: num(r.payment_sum)
  };
}

export async function getExpeditorVisitsReportDataset(
  tenantId: number,
  f: ExpeditorVisitsReportFilters,
  actor?: ReportActor
) {
  const capped: ExpeditorVisitsReportFilters = {
    ...f,
    page: 1,
    limit: EXPEDITOR_VISITS_DATASET_CAP
  };
  const report = await getExpeditorVisitsReport(tenantId, capped, actor);
  const truncated = report.total > report.rows.length;
  return {
    fields: EXPEDITOR_VISITS_PIVOT_FIELDS,
    rows: report.rows.map(rowToRecord),
    total: report.total,
    truncated,
    period_from: report.period_from,
    period_to: report.period_to
  };
}