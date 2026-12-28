/** Scope statistikasi: ism bor bo‘lsa faqat ism. Smart-kod ism yo‘qida. */
export function scopeAgentLabel(
  name: string | null | undefined,
  userId: number,
  smartCode: string | null | undefined
): string {
  const n = (name ?? "").trim();
  if (n) return n;
  const s = (smartCode ?? "").trim();
  if (s) return s;
  return String(userId);
}
