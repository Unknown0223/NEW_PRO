import {
  cashDirectionLabel,
  cashTxnKindLabel,
  legacyPaymentDisplayLabel
} from "./pivot-display-labels.pure";
import {
  resolvePaymentMethodRefToLabel,
  type PaymentMethodEntryDto
} from "../tenant-settings/finance-refs";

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

function paymentMethodLabel(
  raw: string,
  pmEntries: PaymentMethodEntryDto[]
): string {
  const pmRaw = raw.trim();
  if (!pmRaw) return "";
  const fromCatalog = resolvePaymentMethodRefToLabel(pmRaw, pmEntries);
  if (fromCatalog && fromCatalog !== pmRaw) return fromCatalog;
  const legacy = legacyPaymentDisplayLabel(pmRaw);
  if (legacy !== pmRaw) return legacy;
  return fromCatalog || pmRaw;
}

/** Dataset grain: tip/yo‘nalish/to‘lov — RU nom. */
export function mapCashTransactionsDisplayRow(
  row: CashTxnRawRow,
  pmEntries: PaymentMethodEntryDto[]
): CashTxnRawRow {
  return {
    ...row,
    txn_kind: cashTxnKindLabel(row.txn_kind),
    direction: cashDirectionLabel(row.direction),
    payment_method: paymentMethodLabel(row.payment_method, pmEntries)
  };
}
