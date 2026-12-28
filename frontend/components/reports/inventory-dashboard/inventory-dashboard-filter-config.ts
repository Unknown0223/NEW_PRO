import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const INVENTORY_DASHBOARD_PIVOT_FILTER_FIELDS: FlatReportFilterField[] = [
  {
    kind: "select",
    paramKey: "status",
    optionsFrom: "statuses",
    defaultValue: "active",
    placeholder: "Статус"
  },
  {
    kind: "select",
    paramKey: "agent_id",
    optionsFrom: "agents",
    defaultValue: "",
    placeholder: "Агент"
  }
];

export const INVENTORY_DASHBOARD_PIVOT_FILTER_CONFIG = {
  title: "Отчет по инвентарю (Дашборд)",
  description: "Сводка по инвентарю (SalesDoc /report/pivotInventory/dashboard).",
  apiPath: "inventory-dashboard",
  exportPermission: "reports.po_inventaryu.export",
  exportFilename: "inventory-dashboard.xlsx",
  tablePrefsId: "report.inventory-dashboard.vp.v1",
  filterGridCols: 9,
  filterFields: INVENTORY_DASHBOARD_PIVOT_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "inventory_type"
} as FlatReportConfig;
