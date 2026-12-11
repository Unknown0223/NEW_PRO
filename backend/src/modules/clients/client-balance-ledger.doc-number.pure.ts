/** Shelf-return / refund payment rows: show linked order doc (d0_*), else payment number. */

export function isLedgerReturnPaymentDoc(
  note: string | null | undefined,
  entryKind: string | null | undefined
): boolean {
  if (String(entryKind ?? "") === "refund") return true;
  const n = (note ?? "").trim();
  return (
    n === "Возврат" ||
    n === "Возврат с полки" ||
    n.startsWith("Возврат ·") ||
    n.startsWith("Vazvrat:")
  );
}

export function resolveLedgerPaymentDocNumber(args: {
  paymentNumber: string | null | undefined;
  linkedOrderNumber: string | null | undefined;
  note: string | null | undefined;
  entryKind: string | null | undefined;
}): string | null {
  const pay = (args.paymentNumber ?? "").trim() || null;
  const ord = (args.linkedOrderNumber ?? "").trim() || null;
  if (isLedgerReturnPaymentDoc(args.note, args.entryKind)) {
    return ord ?? pay;
  }
  return pay;
}
