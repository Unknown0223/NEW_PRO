import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const STOCK_BALANCES_FILTER_FIELDS: FlatReportFilterField[] = [
  {
    kind: "select",
    paramKey: "purpose",
    optionsFrom: "purposes",
    defaultValue: "sales",
    placeholder: "Назначение",
    staticOptions: [
      { id: "sales", label: "Продажи" },
      { id: "return", label: "Возврат" },
      { id: "reserve", label: "Резерв" }
    ]
  },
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
    paramKey: "qty_mode",
    optionsFrom: "qty_modes",
    defaultValue: "all",
    placeholder: "Остаток",
    staticOptions: [
      { id: "all", label: "Все" },
      { id: "positive", label: "Только положительные" },
      { id: "zero", label: "Нулевые" }
    ]
  },
  {
    kind: "select",
    paramKey: "sort",
    optionsFrom: "sorts",
    defaultValue: "name_asc",
    placeholder: "Сортировка",
    staticOptions: [
      { id: "name_asc", label: "Название А→Я" },
      { id: "name_desc", label: "Название Я→А" },
      { id: "available_desc", label: "Доступно ↓" }
    ]
  },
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
