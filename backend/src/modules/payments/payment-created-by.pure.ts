function trimLabel(value: string | null | undefined): string | null {
  const t = value?.trim();
  return t ? t : null;
}

/**
 * «Кто создал» — faqat haqiqiy yaratuvchi.
 * `created_by_user_id` bo‘lsa shu User (operator yoki agent o‘zi yaratgan bo‘lsa — agent).
 * Aks holda import `source_created_by`. Ledger agent alohida — bu yerga qo‘shilmaydi.
 */
export function resolvePaymentCreatedByName(opts: {
  createdByUserId?: number | null;
  userName?: string | null;
  userLogin?: string | null;
  sourceCreatedBy?: string | null;
}): string | null {
  const uid = opts.createdByUserId;
  if (uid != null && Number.isFinite(uid) && uid > 0) {
    return trimLabel(opts.userName) || trimLabel(opts.userLogin);
  }
  return trimLabel(opts.sourceCreatedBy);
}
