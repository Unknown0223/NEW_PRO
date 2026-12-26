import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const UNIVERSAL_VISITS_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "multiSelect",
    paramKey: "supervisor_ids",
    optionsFrom: "supervisors",
    placeholder: "Супервайзер"
  },
  { kind: "multiSelect", paramKey: "agent_ids", optionsFrom: "agents", placeholder: "Агент" },
  {
    kind: "multiSelect",
    paramKey: "visit_kinds",
    optionsFrom: "visit_kinds",
    placeholder: "Тип визита"
  },
  { kind: "multiSelect", paramKey: "statuses", optionsFrom: "statuses", placeholder: "Статус заказа" },
  {
    kind: "multiSelect",
    paramKey: "client_categories",
    optionsFrom: "client_categories",
    placeholder: "Категория клиента"
  },
  {
    kind: "multiSelect",
    paramKey: "territory_1_list",
    optionsFrom: "territory_1",
    placeholder: "Зона"
  },
  {
    kind: "multiSelect",
    paramKey: "territory_2_list",
    optionsFrom: "territory_2",
    placeholder: "Область"
  },
  {
    kind: "multiSelect",
    paramKey: "territory_3_list",
    optionsFrom: "territory_3",
    placeholder: "Город"
  }
];

/** FlatReportFilters shell — Virtual Pivot (SalesDoc `/pivot/planVisit`). */
export const UNIVERSAL_VISITS_FILTER_CONFIG = {
  title: "Универсальный отчет по посещениям",
  description: "Посещения по агентам (SalesDoc /pivot/planVisit).",
  apiPath: "universal-visits",
  exportPermission: "reports.universalnyy_vizity.export",
  exportFilename: "universalnyy-vizity.xlsx",
  tablePrefsId: "report.universal-visits.vp.v1",
  filterGridCols: 9,
  filterFields: UNIVERSAL_VISITS_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "agent_id"
} as FlatReportConfig;