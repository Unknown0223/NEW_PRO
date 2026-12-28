function piece(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n + 1e-9);
}

/** Shartsiz bonus: operator savdo/bonusni alohida kiritadi; jami qoldiqdan oshmaydi. */
export function capSnapshotReturnSplit(input: {
  paidQty: number;
  bonusQty: number;
  remainingPaid: number;
  remainingBonus: number;
  remainingTotal: number;
}): { paid: number; bonus: number } {
  const remPaid = piece(input.remainingPaid);
  const remBonus = piece(input.remainingBonus);
  const remTotal = piece(input.remainingTotal);
  let paid = Math.min(piece(input.paidQty), remPaid);
  let bonus = Math.min(piece(input.bonusQty), remBonus);
  const cap = Math.min(remTotal, remPaid + remBonus);
  if (paid + bonus > cap) {
    bonus = Math.max(0, cap - paid);
    if (paid + bonus > cap) paid = cap;
  }
  return { paid, bonus };
}

/** Bonus qaytarish: katalogdagi barcha mahsulotlar ochiq. */
export function snapshotBonusProductOptions(
  productId: number,
  productName: string,
  catalog: Array<{ id: number; name: string }>
): Array<{ id: number; label: string }> {
  const seen = new Set<number>();
  const out: Array<{ id: number; label: string }> = [];
  const push = (id: number, label: string) => {
    if (!Number.isFinite(id) || id < 1 || seen.has(id)) return;
    seen.add(id);
    out.push({ id, label });
  };
  push(productId, productName);
  for (const p of catalog) {
    push(p.id, p.id === productId ? productName : p.name);
  }
  return out;
}

export function orderPickUsesSnapshotBonus(order: {
  applied_auto_bonus_rule_ids?: unknown;
  applied_bonus_rules_snapshot?: unknown;
  bonus_qty?: string | number | null;
}): boolean {
  const bonusQty = Number.parseFloat(String(order.bonus_qty ?? "0").replace(",", "."));
  const hasBonus = Number.isFinite(bonusQty) && bonusQty > 0;
  const empty = (raw: unknown) => raw == null || (Array.isArray(raw) && raw.length === 0);
  return hasBonus && empty(order.applied_auto_bonus_rule_ids) && empty(order.applied_bonus_rules_snapshot);
}
