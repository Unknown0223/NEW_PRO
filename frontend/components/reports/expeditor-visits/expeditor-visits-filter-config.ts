import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const EXPEDITOR_VISITS_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "multiSelect",
    paramKey: "expeditor_ids",
    optionsFrom: "expeditors",
    placeholder: "Экспедитор"
  }
];

/** FlatReportFilters shell — Virtual Pivot (SalesDoc `/pivot/expeditor`). */
export const EXPEDITOR_VISITS_FILTER_CONFIG = {
  title: "Визиты экспедиторов",
  description: "Посещения по экспедиторам (SalesDoc /pivot/expeditor).",
  apiPath: "expeditor-visits",
  exportPermission: "reports.vizity_ekspedirov.export",
  exportFilename: "vizity-ekspedirov.xlsx",
  tablePrefsId: "report.expeditor-visits.vp.v1",
  filterGridCols: 9,
  filterFields: EXPEDITOR_VISITS_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "expeditor_id"
} as FlatReportConfig;