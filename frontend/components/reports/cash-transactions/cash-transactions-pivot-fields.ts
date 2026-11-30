import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const CASH_TRANSACTIONS_DEFAULT_FLAT_FIELD_IDS = [
  "occurred_at",
  "txn_kind",
  "direction",
  "counterparty",
  "payment_method",
  "amount",
  "note"
] as const;

export const CASH_TRANSACTIONS_PIVOT_FIELDS: PivotField[] = [
  { id: "txn_id", label: "ИД", dataType: "number" },
  { id: "txn_kind", label: "ТИП ОПЕРАЦИИ", dataType: "string" },
  { id: "occurred_at", label: "ДАТА", dataType: "date" },
  { id: "amount", label: "СУММА", dataType: "number" },
  { id: "direction", label: "НАПРАВЛЕНИЕ", dataType: "string" },
  { id: "payment_method", label: "СПОСОБ", dataType: "string" },
  { id: "cash_desk_id", label: "ИД КАССЫ", dataType: "number" },
  { id: "counterparty", label: "КОНТРАГЕНТ", dataType: "string" },
  { id: "note", label: "ПРИМЕЧАНИЕ", dataType: "string" }
];

export function buildCashTransactionsFlatPivotConfig(base?: Partial<PivotConfig>): PivotConfig {
  const available = new Set(CASH_TRANSACTIONS_PIVOT_FIELDS.map((f) => f.id));
  const rows = CASH_TRANSACTIONS_DEFAULT_FLAT_FIELD_IDS.filter((id) => available.has(id));
  return flattenConfigZones({
    rows,
    columns: [],
    values: [],
    reportFilters: [],
    filters: [],
    options: {
      showGrandTotal: false,
      showSubtotals: false,
      showColumnTotals: false,
      compactMode: false,
      layoutForm: "flat",
      drillDown: false
    },
    ...base
  });
}

export function selectionFromConfig(config: PivotConfig) {
  return {
    layoutForm: "flat" as const,
    grandTotals: "none" as const,
    subtotals: "none" as const
  } satisfies LayoutOptionsSelection;
}

export function applyCashTransactionsLayoutOptions(from: PivotConfig | undefined, sel: LayoutOptionsSelection) {
  void sel;
  return buildCashTransactionsFlatPivotConfig(from);
}

export function buildCashTransactionsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  return buildCashTransactionsFlatPivotConfig(from);
}