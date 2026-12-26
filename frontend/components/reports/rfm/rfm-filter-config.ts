import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const RFM_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  { kind: "multiSelect", paramKey: "agent_ids", optionsFrom: "agents", placeholder: "Агент" },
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

/** FlatReportFilters shell — Virtual Pivot (SalesDoc `/pivot/rfm`). */
export const RFM_FILTER_CONFIG = {
  title: "RFM",
  description: "RFM по клиентам за период (SalesDoc /pivot/rfm).",
  apiPath: "rfm",
  exportPermission: "reports.rfm.export",
  exportFilename: "rfm.xlsx",
  tablePrefsId: "report.rfm.vp.v1",
  filterGridCols: 9,
  filterFields: RFM_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "client_id"
} as FlatReportConfig;