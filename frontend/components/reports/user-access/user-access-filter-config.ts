import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const USER_ACCESS_PIVOT_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "multiSelect",
    paramKey: "action_types",
    optionsFrom: "action_types",
    placeholder: "Тип действия"
  }
];

export const USER_ACCESS_PIVOT_FILTER_CONFIG = {
  title: "Доступ пользователей (Pivot)",
  description: "Журнал изменений доступа (SalesDoc /pivot/userAccess, wave 15).",
  apiPath: "user-access",
  exportPermission: "access.upravlenie.export",
  exportFilename: "user-access-pivot.xlsx",
  tablePrefsId: "report.user-access.vp.v1",
  filterGridCols: 9,
  filterFields: USER_ACCESS_PIVOT_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "id"
} as FlatReportConfig;