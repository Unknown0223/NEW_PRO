import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const EXPENSES_PIVOT_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "multiSelect",
    paramKey: "statuses",
    optionsFrom: "statuses",
    placeholder: "Статус"
  }
];

export const EXPENSES_PIVOT_FILTER_CONFIG = {
  title: "Расходы (Pivot)",
  description: "Список расходов (SalesDoc pivot, wave 12).",
  apiPath: "expenses-pivot",
  exportPermission: "cash.rashody.view",
  exportFilename: "expenses-pivot.xlsx",
  tablePrefsId: "report.expenses-pivot.vp.v1",
  filterGridCols: 9,
  filterFields: EXPENSES_PIVOT_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "id"
} as FlatReportConfig;