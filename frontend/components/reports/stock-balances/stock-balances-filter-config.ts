import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const STOCK_BALANCES_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "select", paramKey: "purpose", optionsFrom: "purposes", defaultValue: "sales" },
  {
    kind: "select",
    paramKey: "warehouse_id",
    optionsFrom: "warehouses",
    placeholder: "Склад"
  },
  {
    kind: "select",
    paramKey: "category_id",
    optionsFrom: "categories",
    placeholder: "Категория"
  },
  { kind: "select", paramKey: "qty_mode", optionsFrom: "qty_modes", defaultValue: "all" },
  { kind: "select", paramKey: "sort", optionsFrom: "sorts", defaultValue: "name_asc" },
  { kind: "search", paramKey: "q", placeholder: "Поиск по названию или коду" }
];

export const STOCK_BALANCES_FILTER_CONFIG = {
  title: "Остатки товаров (Pivot)",
  description: "Остатки по складу и товару (SalesDoc stockReport/pivotDetail, wave 9).",
  apiPath: "stock-balances",
  exportPermission: "warehouse.ostatki.copy",
  exportFilename: "stock-balances.xlsx",
  tablePrefsId: "report.stock-balances.vp.v1",
  filterGridCols: 9,
  filterFields: STOCK_BALANCES_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "product_id"
} as FlatReportConfig;