function trimLabel(value: string | null | undefined): string | null {
  const t = value?.trim();
  return t ? t : null;
}

/**
 * «Кто создал» — faqat haqiqiy yaratuvchi.
 * `created_by_user_id` bo‘lsa User (operator); aks holda import `source_created_by`.
 * Agent hech qachon bu yerga tushmaydi.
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
