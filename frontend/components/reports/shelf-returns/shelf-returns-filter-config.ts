import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const SHELF_RETURNS_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange" },
  {
    kind: "select",
    paramKey: "date_type",
    optionsFrom: "date_types",
    defaultValue: "shipped_date",
    placeholder: "Дата по"
  },
  { kind: "multiSelect", paramKey: "statuses", optionsFrom: "statuses", placeholder: "Статус" },
  { kind: "multiSelect", paramKey: "agent_ids", optionsFrom: "agents", placeholder: "Агент" },
  {
    kind: "multiSelect",
    paramKey: "expeditor_ids",
    optionsFrom: "expeditors",
    placeholder: "Экспедитор"
  },
  {
    kind: "multiSelect",
    paramKey: "category_ids",
    optionsFrom: "categories",
    placeholder: "Категории продуктов"
  },
  {
    kind: "multiSelect",
    paramKey: "warehouse_ids",
    optionsFrom: "warehouses",
    placeholder: "Склад"
  },
  {
    kind: "multiSelect",
    paramKey: "payment_methods",
    optionsFrom: "payment_methods",
    placeholder: "Способ оплаты"
  },
  {
    kind: "multiSelect",
    paramKey: "price_types",
    optionsFrom: "price_types",
    placeholder: "Тип цены"
  },
  {
    kind: "multiSelect",
    paramKey: "client_categories",
    optionsFrom: "client_categories",
    placeholder: "Категории клиентов"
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

/** FlatReportFilters shell — Virtual Pivot (SalesDoc `/pivot/defect`). */
export const SHELF_RETURNS_FILTER_CONFIG = {
  title: "Отчет по возвратам (возврат с полки)",
  description: "Строки возврата с полки за период (SalesDoc /pivot/defect).",
  apiPath: "shelf-returns",
  exportPermission: "reports.vozvrat_s_polki.export",
  exportFilename: "vozvrat-s-polki.xlsx",
  tablePrefsId: "report.shelf-returns.vp.v1",
  dateTypeAsRadio: true,
  filterGridCols: 9,
  filterFields: SHELF_RETURNS_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "order_id"
} as FlatReportConfig;