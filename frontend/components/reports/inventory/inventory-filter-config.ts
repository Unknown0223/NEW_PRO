import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const INVENTORY_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "select",
    paramKey: "date_type",
    optionsFrom: "date_types",
    defaultValue: "order_date",
    placeholder: "Дата по"
  },
  {
    kind: "select",
    paramKey: "client_active",
    optionsFrom: "client_active",
    defaultValue: "all",
    placeholder: "Активность"
  },
  {
    kind: "multiSelect",
    paramKey: "inventory_types",
    optionsFrom: "inventory_types",
    placeholder: "Тип инвентаря"
  },
  {
    kind: "multiSelect",
    paramKey: "payment_methods",
    optionsFrom: "payment_methods",
    placeholder: "Тип оплаты"
  },
  {
    kind: "multiSelect",
    paramKey: "category_ids",
    optionsFrom: "categories",
    placeholder: "Категория товара"
  },
  { kind: "multiSelect", paramKey: "statuses", optionsFrom: "statuses", placeholder: "Статус" },
  {
    kind: "multiSelect",
    paramKey: "supervisor_ids",
    optionsFrom: "supervisors",
    placeholder: "Супервайзер"
  },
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

/** FlatReportFilters shell — Virtual Pivot (SalesDoc Inventorization, wave 8). */
export const INVENTORY_FILTER_CONFIG = {
  title: "По инвентарю",
  description: "Инвентаризация клиентов (SalesDoc Inventorization).",
  apiPath: "inventory",
  exportPermission: "reports.po_inventaryu.export",
  exportFilename: "po-inventaryu.xlsx",
  tablePrefsId: "report.inventory.vp.v2",
  dateTypeAsRadio: true,
  filterGridCols: 9,
  filterFields: INVENTORY_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "client_id"
} as FlatReportConfig;