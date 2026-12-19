import type { FlatReportConfig, FlatReportFilterField } from "@/components/reports/flat-report/types";

export const CASH_TRANSACTIONS_FILTER_FIELDS: FlatReportFilterField[] = [
  { kind: "dateRange", fromKey: "date_from", toKey: "date_to" },
  {
    kind: "select",
    paramKey: "cash_desk_id",
    optionsFrom: "cash_desks",
    defaultValue: "",
    placeholder: "Касса"
  }
];

export const CASH_TRANSACTIONS_FILTER_CONFIG = {
  title: "Операции кассы (Pivot)",
  description: "Движения по кассе (SalesDoc /pivot/transactions, wave 11).",
  apiPath: "cash-transactions",
  exportPermission: "cash.otchety.export",
  exportFilename: "cash-transactions.xlsx",
  tablePrefsId: "report.cash-transactions.vp.v1",
  filterGridCols: 9,
  filterFields: CASH_TRANSACTIONS_FILTER_FIELDS,
  columns: [],
  totalsKeys: [],
  rowKey: "row_key"
} as FlatReportConfig;