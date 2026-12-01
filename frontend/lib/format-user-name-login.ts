/** Hisob: `Ism (login)` — login qavs ichida. */
export function formatUserNameLogin(
  name: string | null | undefined,
  login: string | null | undefined
): string {
  const n = (name ?? "").trim();
  const l = (login ?? "").trim();
  if (n && l) return `${n} (${l})`;
  if (n) return n;
  if (l) return l;
  return "";
}
