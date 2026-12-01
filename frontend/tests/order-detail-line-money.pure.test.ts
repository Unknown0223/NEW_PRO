import { describe, expect, it } from "vitest";
import { orderDetailLineMoney } from "@/lib/order-detail-line-money";
import type { OrderItemRow } from "@/components/orders/order-detail-view";

function item(over: Partial<OrderItemRow>): OrderItemRow {
  return {
    id: 1,
    product_id: 1,
    sku: "A",
    name: "A",
    qty: "10",
    price: "100",
    total: "900",
    is_bonus: false,
    discount_pct: "10",
    ...over
  } as OrderItemRow;
}

describe("orderDetailLineMoney", () => {
  it("net + foizdan gross va skidka summasini hisoblaydi", () => {
    const m = orderDetailLineMoney(item({}), 0);
    expect(m.net).toBe(900);
    expect(m.pct).toBe(10);
    expect(m.gross).toBeCloseTo(1000, 5);
    expect(m.discountAmount).toBeCloseTo(100, 5);
  });

  it("bonus qator — nollar", () => {
    const m = orderDetailLineMoney(item({ is_bonus: true, total: "0" }), 10);
    expect(m).toEqual({ gross: 0, discountAmount: 0, net: 0, pct: 0 });
  });
});
