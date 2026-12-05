/** Merge/cleanup tomonga surilgan hodim — slot/login qayta ochilmasin. */
export function isTombstonedStaffIdentity(input: {
  code?: string | null;
  login?: string | null;
}): boolean {
  const code = (input.code ?? "").trim().toUpperCase();
  const login = (input.login ?? "").trim().toLowerCase();
  if (code.startsWith("DEL-")) return true;
  if (login.startsWith("deleted_")) return true;
  return false;
}
