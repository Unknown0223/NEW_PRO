/** Kompaniya rasxodi hisobotida faqat tasdiqlangan, arxivlanmagan qatorlar pul hisoblanadi. */
export function countsInCompanyExpenseSummary(row: { status: string; deleted_at?: Date | null }): boolean {
  return row.deleted_at == null && row.status === "approved";
}

export function compareMoneyDesc(a: string, b: string): number {
  const left = Number(a);
  const right = Number(b);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return b.localeCompare(a);
  return right - left;
}

/** Ekran `cancel_reason_ref` yuboradi, jadval `delete_reason_ref`. Ikkalasi ham qabul qilinadi. */
export function expenseVoidReason(query: {
  delete_reason_ref?: string | null;
  cancel_reason_ref?: string | null;
}): string | null {
  const raw = query.delete_reason_ref?.trim() || query.cancel_reason_ref?.trim() || "";
  return raw ? raw.slice(0, 128) : null;
}
