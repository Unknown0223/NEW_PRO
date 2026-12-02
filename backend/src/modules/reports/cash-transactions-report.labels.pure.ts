import {
  cashDirectionLabel,
  cashTxnKindLabel,
  resolvePivotPaymentMethodLabel
} from "./pivot-display-labels.pure";
import type { PaymentMethodEntryDto } from "../tenant-settings/finance-refs";

export type CashTxnRawRow = {
  txn_id: number;
  txn_kind: string;
  occurred_at: string;
  amount: number;
  direction: string;
  payment_method: string;
  cash_desk_id: number;
  counterparty: string;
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
