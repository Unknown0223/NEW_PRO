import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const UNIVERSAL_DISCOUNTS_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  { kind: "multiSelect", paramKey: "agent_ids", optionsFrom: "agents", placeholder: "Агент" }
];

/** Shell for FlatReportFilters — Virtual Pivot workspace. */
export const UNIVERSAL_DISCOUNTS_FILTER_CONFIG = {
  title: "Универсальный отчет по скидкам",
  apiPath: "universal-discounts",
  exportPermission: "reports.universalnyy_skidki.export",
  exportFilename: "universalnyy-skidki.xlsx",
  tablePrefsId: "report.universal-discounts.v1",
  filterGridCols: 9,
  filterFields: UNIVERSAL_DISCOUNTS_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "order_id"
} as FlatReportConfig;