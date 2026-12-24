import type { OrderItemSummary } from "./returns-enhanced.types";

export type ProductReturnPool = {
  max_paid: number;
  max_bonus: number;
  unit_price_paid: number;
  unit_price_bonus: number;
};

function pieceQty(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n + 1e-9);
}

export function buildProductReturnPools(items: OrderItemSummary[]): Map<number, ProductReturnPool> {
  const poolByProduct = new Map<number, ProductReturnPool>();
  const paidValue = new Map<number, number>();
  const bonusValue = new Map<number, number>();
  const bonusProductIds = new Set<number>();

  for (const it of items) {
    const q = pieceQty(Number.parseFloat(String(it.qty).replace(/\s/g, "").replace(",", ".")));
    if (q <= 0) continue;
    const price = Number.parseFloat(String(it.price).replace(/\s/g, "").replace(",", "."));
    const up = Number.isFinite(price) ? price : 0;
    const pid = it.product_id;
    const cur = poolByProduct.get(pid) ?? {
      max_paid: 0,
      max_bonus: 0,
      unit_price_paid: 0,
      unit_price_bonus: 0
    };
    if (it.is_bonus) {
      cur.max_bonus += q;
      bonusValue.set(pid, (bonusValue.get(pid) ?? 0) + q * up);
      bonusProductIds.add(pid);
    } else {
      cur.max_paid += q;
      paidValue.set(pid, (paidValue.get(pid) ?? 0) + q * up);
    }
    poolByProduct.set(pid, cur);
  }

  for (const [pid, cur] of poolByProduct) {
    if (cur.max_paid > 0) cur.unit_price_paid = (paidValue.get(pid) ?? 0) / cur.max_paid;
    if (cur.max_bonus > 0) cur.unit_price_bonus = (bonusValue.get(pid) ?? 0) / cur.max_bonus;
    poolByProduct.set(pid, cur);
  }

  // Bonus faqat zakazda bonus qatori bor mahsulotlarda; qolganlar faqat опл.
  if (bonusProductIds.size > 0) {
    for (const [pid, cur] of poolByProduct) {
      if (!bonusProductIds.has(pid) && cur.max_bonus > 0) {
        cur.max_paid += cur.max_bonus;
        cur.max_bonus = 0;
      }
      poolByProduct.set(pid, cur);
    }
  }

  return poolByProduct;
}
