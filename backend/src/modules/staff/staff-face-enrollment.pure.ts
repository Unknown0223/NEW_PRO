/** Sozlama yoqilgan bo‘lsa, yangi xodim kartasi etalon yuzsiz saqlanmaydi. */
export function staffCreateBlockedWithoutFace(opts: {
  requireEnrollment: boolean;
  faceImageBase64?: string | null;
}): boolean {
  if (opts.requireEnrollment !== true) return false;
  const raw = opts.faceImageBase64?.trim() ?? "";
  return raw.length < 32;
}
