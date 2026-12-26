import type { ReportActor } from "./client-sales-4-report.service";
import { getVisitsReport } from "./visits-report.report";
import type { VisitsReportFilters, VisitsReportRow } from "./visits-report.types";

export const UNIVERSAL_VISITS_DATASET_CAP = 5000;

export type UniversalVisitsPivotFieldMeta = {
  id: string;
  label: string;
  dataType: "string" | "number" | "date";
};

/** Agent KPI grain — SalesDoc `/pivot/planVisit`, FlatReport universal-visits. */
export const UNIVERSAL_VISITS_PIVOT_FIELDS: UniversalVisitsPivotFieldMeta[] = [
  { id: "agent_id", label: "ИД АГЕНТА", dataType: "number" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "okb", label: "ОКБ", dataType: "number" },
  { id: "akb", label: "АКБ", dataType: "number" },
  { id: "orders_count", label: "КОЛ-ВО ЗАКАЗ.", dataType: "number" },
  { id: "sales_sum", label: "СУММА", dataType: "number" },
  { id: "refusals", label: "ОТКАЗЫ", dataType: "number" },
  { id: "photo_reports", label: "ФОТООТЧЁТЫ", dataType: "number" },
  { id: "visited", label: "ПОСЕЩЁННЫЕ", dataType: "number" },
  { id: "not_visited", label: "НЕПОСЕЩЕННЫЕ", dataType: "number" },
  { id: "planned", label: "ПЛАН", dataType: "number" },
  { id: "visit_pct", label: "% ПОСЕЩ.", dataType: "number" }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function rowToRecord(r: VisitsReportRow): Record<string, unknown> {
  return {
    agent_id: r.agent_id,
    agent_name: r.agent_name,
    okb: r.okb,
    akb: r.akb,
    orders_count: r.orders_count,
    sales_sum: num(r.sales_sum),
    refusals: r.refusals,
    photo_reports: r.photo_reports,
    visited: r.visited,
    not_visited: r.not_visited,
    planned: r.planned,
    visit_pct: r.visit_pct
  };
}

/** Agent visit KPI rows for Virtual Pivot (reuses visits report, cap 5000). */
export async function getUniversalVisitsReportDataset(
  tenantId: number,
  f: VisitsReportFilters,
  actor?: ReportActor
) {
  const capped: VisitsReportFilters = {
    ...f,
    page: 1,
    limit: UNIVERSAL_VISITS_DATASET_CAP
  };
  const report = await getVisitsReport(tenantId, capped, actor);
  const truncated = report.total > report.rows.length;
  return {
    fields: UNIVERSAL_VISITS_PIVOT_FIELDS,
    rows: report.rows.map(rowToRecord),
    total: report.total,
    truncated,
    period_from: report.period_from,
    period_to: report.period_to
  };
}