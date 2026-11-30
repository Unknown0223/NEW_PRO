import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const STOCK_RECEIPTS_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange", fromKey: "date_from", toKey: "date_to" },
  {
    kind: "select",
    paramKey: "warehouse_id",
    optionsFrom: "warehouses",
    defaultValue: "",
    placeholder: "Склад"
  },
  {
    kind: "select",
    paramKey: "category_id",
    optionsFrom: "categories",
    defaultValue: "",
    placeholder: "Категория"
  },
  {
    kind: "select",
    paramKey: "supplier_id",
    optionsFrom: "suppliers",
    defaultValue: "",
    placeholder: "Поставщик"
  },
  { kind: "search", paramKey: "q", placeholder: "Поиск по товару" }
];

export const STOCK_RECEIPTS_FILTER_CONFIG = {
  title: "Отчёт по приходам (Pivot)",
  description: "Приходы за период по товарам (SalesDoc /pivot/purchase, wave 10).",
  apiPath: "stock-receipts",
  exportPermission: "warehouse.postuplenie.export",
  exportFilename: "stock-receipts.xlsx",
  tablePrefsId: "report.stock-receipts.vp.v1",
  filterGridCols: 9,
  filterFields: STOCK_RECEIPTS_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "product_id"
} as FlatReportConfig;
