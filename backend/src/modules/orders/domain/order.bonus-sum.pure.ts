function parseNum(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (raw == null || raw === "") return 0;
  const n = Number.parseFloat(String(raw).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Import ba'zan bonus donasini `bonus_sum` ga yozgan.
 * Bonus qatorida pul bo'lsa — shu pul. `bonus_sum` donaga teng bo'lsa — 0.
 */
export function normalizeOrderBonusSumMoney(input: {
  bonusSum: string | number | null | undefined;
  bonusQty: string | number | null | undefined;
  bonusLineTotal: string | number | null | undefined;
}): string {
  const lineTotal = parseNum(input.bonusLineTotal);
  if (lineTotal > 0) return String(lineTotal);
  const sum = parseNum(input.bonusSum);
  const qty = parseNum(input.bonusQty);
  if (qty > 0 && sum > 0 && Math.abs(sum - qty) < 1e-9) return "0";
  return String(input.bonusSum ?? "0");
}

export function normalizeOrderBonusSumFromItems(
  bonusSum: string,
  items: ReadonlyArray<{
    is_bonus: boolean;
    qty: { toString(): string } | string | number;
    total: { toString(): string } | string | number;
  }>
): string {
  let qty = 0;
  for (const it of items) {
    if (!it.is_bonus) continue;
    qty += parseNum(typeof it.qty === "object" ? it.qty.toString() : it.qty);
  }
  return normalizeOrderBonusSumMoney({
    bonusSum,
    bonusQty: String(qty),
    bonusLineTotal: sumBonusLineTotal(items)
  });
}

export function sumBonusLineTotal(
  items: ReadonlyArray<{ is_bonus: boolean; total: { toString(): string } | string | number }>
): string {
  let sum = 0;
  for (const it of items) {
    if (!it.is_bonus) continue;
    sum += parseNum(typeof it.total === "object" ? it.total.toString() : it.total);
  }
  return String(sum);
}
