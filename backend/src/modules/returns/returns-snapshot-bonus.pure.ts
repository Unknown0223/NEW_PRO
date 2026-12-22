/** Shartsiz (SalesDoc) bonus: qoida yo‘q, faqat snapshot dona. */

function jsonListEmpty(raw: unknown): boolean {
  if (raw == null) return true;
  if (Array.isArray(raw)) return raw.length === 0;
  return false;
}

export function orderBonusReturnUsesSnapshot(input: {
  appliedAutoBonusRuleIds: unknown;
  appliedBonusRulesSnapshot: unknown;
  hasBonusLines: boolean;
}): boolean {
  if (!input.hasBonusLines) return false;
  return jsonListEmpty(input.appliedAutoBonusRuleIds) && jsonListEmpty(input.appliedBonusRulesSnapshot);
}

export function snapshotFlagFromOrderRow(o: {
  applied_auto_bonus_rule_ids: unknown;
  applied_bonus_rules_snapshot: unknown;
  items: Array<{ is_bonus: boolean }>;
}): boolean {
  return orderBonusReturnUsesSnapshot({
    appliedAutoBonusRuleIds: o.applied_auto_bonus_rule_ids,
    appliedBonusRulesSnapshot: o.applied_bonus_rules_snapshot,
    hasBonusLines: o.items.some((it) => it.is_bonus)
  });
}

function piece(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n + 1e-9);
}

/** Operator qo‘lda kiritadi; savdo/bonus qoldig‘i va jami qoldiqdan oshmaydi. */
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

/** Po zakaz — shu zakaz; erkin polki — davrdagi barcha zakazlar snapshot. */
export function resolveCreatePeriodSnapshotBonus(input: {
  orderId?: number | null;
  orderSnapshot: boolean;
  periodSnapshot: boolean;
}): boolean {
  if (input.orderId != null && input.orderId > 0) return input.orderSnapshot;
  return input.periodSnapshot;
}
