import { describe, expect, it } from "vitest";
import { priceByProductFromItems } from "../src/modules/returns/returns-enhanced.compute";
import { buildProductReturnPools } from "../src/modules/returns/returns-bonus-reverse.pools";
import type { OrderItemSummary } from "../src/modules/returns/returns-enhanced.types";

function item(
  pid: number,
  qty: number,
  price: number,
  isBonus = false
): OrderItemSummary {
  return {
    product_id: pid,
    sku: `sku-${pid}`,
    name: `p${pid}`,
    unit: "dona",
    qty: String(qty),
    price: String(price),
    total: String(qty * price),
    is_bonus: isBonus,
    order_id: 1,
    order_number: "d0_5996",
    category_id: null
  };
}

describe("buildProductReturnPools dual price", () => {
  it("bir mahsulotning ikki pullik narxini oxirgi qator bilan almashtirmaydi", () => {
    const pools = buildProductReturnPools([
      item(145, 2, 23300),
      item(145, 12, 25500)
    ]);
    const pool = pools.get(145);
    expect(pool?.max_paid).toBe(14);
    expect(pool?.unit_price_paid).toBeCloseTo(352600 / 14, 6);
    expect((pool?.unit_price_paid ?? 0) * 7).toBeCloseTo(176300, 4);
  });
});

describe("priceByProductFromItems dual price", () => {
  it("qaytarish narxi oxirgi qator emas, pullik qatorlar o'rtachasi", () => {
    const m = priceByProductFromItems([
      { product_id: 145, price: "23300", qty: "2", is_bonus: false },
      { product_id: 145, price: "25500", qty: "12", is_bonus: false },
      { product_id: 145, price: "0", qty: "1", is_bonus: true }
    ]);
    expect(m.get(145)).toBeCloseTo(352600 / 14, 6);
  });
});
