/** Ko‘rinish: ism bor bo‘lsa faqat ism; login faqat ism yo‘qida. Tartib o‘zgarmaydi. */
export function formatUserNameLogin(
  name: string | null | undefined,
  login: string | null | undefined
): string {
  const n = (name ?? "").trim();
  if (n) return n;
  return (login ?? "").trim();
}
