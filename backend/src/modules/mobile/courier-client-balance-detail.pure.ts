/**
 * Dastavchi «Qarzdorlar» kartasi `client_balances.balance` ni ko‘rsatadi.
 * Ledger yig‘indisi shu summadan farq qilishi mumkin — ichki sheet ham kartadagini oladi.
 */
export function courierShownClientBalance(storedBalance: number): number {
  if (!Number.isFinite(storedBalance)) return 0;
  return storedBalance;
}

export type OrderShare = { agentKey: number; sum: number };

/** Zakaz ulushi bo‘yicha balans. Ulushlar yig‘indisi `total` ga teng. */
export function sharesOfBalance(total: number, parts: OrderShare[]): Map<number, number> {
  const totalOrder = parts.reduce((s, p) => s + p.sum, 0);
  const out = new Map<number, number>();
  for (const p of parts) {
    const share = totalOrder > 0 ? p.sum / totalOrder : 0;
    out.set(p.agentKey, (out.get(p.agentKey) ?? 0) + total * share);
  }
  return out;
}
