function trimLabel(value: string | null | undefined): string | null {
  const t = value?.trim();
  return t ? t : null;
}

function normName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[''`ʻʼ‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** User nomi va SD `source_created_by` bir odammi (qisqa/uzun variant). */
export function paymentCreatorNamesCompatible(
  userName: string | null | undefined,
  sourceCreatedBy: string | null | undefined
): boolean {
  const a = normName(userName ?? "");
  const b = normName(sourceCreatedBy ?? "");
  if (!a || !b) return true;
  return a.includes(b) || b.includes(a);
}

/**
 * «Кто создал» — faqat haqiqiy yaratuvchi.
 * `created_by_user_id` bo‘lsa shu User (operator yoki agent o‘zi yaratgan bo‘lsa — agent).
 * Lekin user nomi SD `source_created_by` bilan umuman mos kelmasa — SD yorlig‘iga ishonamiz
 * (noto‘g‘ri user_id bog‘lanishidan himoya).
 * Ledger agent alohida — bu yerga qo‘shilmaydi.
 */
export function resolvePaymentCreatedByName(opts: {
  createdByUserId?: number | null;
  userName?: string | null;
  userLogin?: string | null;
  sourceCreatedBy?: string | null;
}): string | null {
  const uid = opts.createdByUserId;
  const source = trimLabel(opts.sourceCreatedBy);
  const userLabel = trimLabel(opts.userName) || trimLabel(opts.userLogin);

  if (uid != null && Number.isFinite(uid) && uid > 0) {
    if (
      source &&
      userLabel &&
      !paymentCreatorNamesCompatible(userLabel, source)
    ) {
      return source;
    }
    return userLabel;
  }
  return source;
}
