import {
  cashDirectionLabel,
  cashTxnKindLabel,
  resolvePivotPaymentMethodLabel
} from "./pivot-display-labels.pure";
import type { PaymentMethodEntryDto } from "../tenant-settings/finance-refs";

export type CashTxnRawRow = {
  row_key: string;
  txn_id: number;
  doc_number: string;
  txn_kind: string;
  occurred_at: string;
  amount: number;
  direction: string;
  payment_method: string;
  currency: string;
  cash_desk: string;
  counterparty: string;
  client_code: string;
  agent_name: string;
  warehouse_name: string;
  order_number: string;
  created_by: string;
  trade_direction: string;
  payment_id: string;
  filial: string;
  oblast: string;
  territory: string;
  district: string;
  expeditor_name: string;
  expeditor_code: string;
  agent_code: string;
  client_legal_name: string;
  city: string;
  client_category: string;
  note: string;
};

/** Dataset grain: tip/yo‘nalish/to‘lov — RU nom. */
export function mapCashTransactionsDisplayRow(
  row: CashTxnRawRow,
  pmEntries: PaymentMethodEntryDto[]
): CashTxnRawRow {
  return {
    ...row,
    txn_kind: cashTxnKindLabel(row.txn_kind),
    direction: cashDirectionLabel(row.direction),
    payment_method: resolvePivotPaymentMethodLabel(row.payment_method, pmEntries)
  };
}
