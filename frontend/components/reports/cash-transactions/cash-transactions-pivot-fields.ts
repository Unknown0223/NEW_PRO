import type { PivotConfig, PivotField } from "@salec/pivot-engine";
import { flattenConfigZones } from "@/lib/pivot-flat-layout";
import {
  applyPivotLayoutSelection,
  buildClassicPivotConfig,
  layoutSelectionFromConfig
} from "@/lib/pivot-layout-apply";
import type { LayoutOptionsSelection } from "@/components/reports/virtual-pivot-layout-options-dialog";

export type { LayoutOptionsSelection };

export const CASH_TRANSACTIONS_DEFAULT_FLAT_FIELD_IDS = [
  "occurred_at",
  "agent_name",
  "agent_code",
  "counterparty",
  "amount",
  "txn_kind",
  "direction",
  "doc_number",
  "cash_desk",
  "warehouse_name",
  "payment_method",
  "order_number",
  "created_by",
  "payment_id",
  "filial",
  "oblast",
  "territory",
  "expeditor_name",
  "expeditor_code",
  "note"
] as const;

export const CASH_TRANSACTIONS_PIVOT_FIELDS: PivotField[] = [
  { id: "doc_number", label: "НОМЕР", dataType: "string" },
  { id: "txn_kind", label: "ТИП ОПЕРАЦИИ", dataType: "string" },
  { id: "occurred_at", label: "ДАТА", dataType: "date" },
  { id: "direction", label: "ТИП", dataType: "string" },
  { id: "amount", label: "СУММА", dataType: "number" },
  { id: "payment_method", label: "СПОСОБ ОПЛАТЫ", dataType: "string" },
  { id: "currency", label: "ВАЛЮТА", dataType: "string" },
  { id: "cash_desk", label: "КАССА", dataType: "string" },
  { id: "counterparty", label: "КЛИЕНТ", dataType: "string" },
  { id: "client_code", label: "КОД КЛИЕНТА", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "agent_code", label: "КОД АГЕНТА", dataType: "string" },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" },
  { id: "order_number", label: "ЗАКАЗ", dataType: "string" },
  { id: "created_by", label: "СОЗДАЛ", dataType: "string" },
  { id: "trade_direction", label: "НАПРАВЛЕНИЕ ТОРГОВЛИ", dataType: "string" },
  { id: "payment_id", label: "ИД ОПЛАТЫ", dataType: "string" },
  { id: "filial", label: "ФИЛИАЛ", dataType: "string" },
  { id: "oblast", label: "ОБЛАСТЬ", dataType: "string" },
  { id: "territory", label: "ЗОНА", dataType: "string" },
  { id: "district", label: "РАЙОН", dataType: "string" },
  { id: "expeditor_name", label: "ДОСТАВЩИК", dataType: "string" },
  { id: "expeditor_code", label: "КОД ДОСТАВЩИКА", dataType: "string" },
  { id: "client_legal_name", label: "ЮР. НАЗВАНИЕ", dataType: "string" },
  { id: "city", label: "ГОРОД", dataType: "string" },
  { id: "client_category", label: "КАТЕГОРИЯ КЛИЕНТА", dataType: "string" },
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

export function selectionFromConfig(config: PivotConfig): LayoutOptionsSelection {
  return layoutSelectionFromConfig(config);
}

export function buildCashTransactionsClassicPivotConfig(from?: PivotConfig): PivotConfig {
  return buildClassicPivotConfig(
    from,
    new Set(CASH_TRANSACTIONS_PIVOT_FIELDS.map((f) => f.id)),
    ["agent_name", "cash_desk"],
    { fieldId: "amount", aggregation: "SUM", label: "СУММА" }
  );
}

export function applyCashTransactionsLayoutOptions(from: PivotConfig | undefined, sel: LayoutOptionsSelection) {
  return applyPivotLayoutSelection(
    from,
    sel,
    buildCashTransactionsFlatPivotConfig({
      filters: from?.filters ?? [],
      reportFilters: from?.reportFilters ?? [],
      calculatedMeasures: from?.calculatedMeasures
    }),
    buildCashTransactionsClassicPivotConfig(from)
  );
}