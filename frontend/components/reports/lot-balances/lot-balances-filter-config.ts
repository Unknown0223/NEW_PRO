import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const LOT_BALANCES_FILTER_FIELDS: FlatReportFilterField[] = [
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
  { kind: "search", paramKey: "q", placeholder: "Поиск по названию, коду или партии" }
];

export const LOT_BALANCES_FILTER_CONFIG = {
  title: "Остатки по партиям (Pivot)",
  description:
    "Остатки по партиям из перемещений с номером партии (SalesDoc /pivot/lotReport). ОСТАТОК СКЛАДА — сверка со stock.",
  apiPath: "lot-balances",
  exportPermission: "warehouse.ostatki.copy",
  exportFilename: "lot-balances.xlsx",
  tablePrefsId: "report.lot-balances.vp.v1",
  filterGridCols: 9,
  filterFields: LOT_BALANCES_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "batch_no"
} as FlatReportConfig;
