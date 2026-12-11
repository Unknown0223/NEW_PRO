import { describe, expect, it } from "vitest";
import { computePolkiGridDerived } from "../components/orders/order-create/polki-policy/polki-return-policy.derived";
import type { PolkiPairRowModel } from "../components/orders/order-create/types";

function row(partial: Partial<PolkiPairRowModel> & Pick<PolkiPairRowModel, "pair_key" | "product_id">): PolkiPairRowModel {
  return {
    order_id: 1,
    order_number: "1",
    name: "X",
    sku: "x",
    unit: "шт",
    max_paid: 6,
    max_bonus: 2,
    unit_price_paid: 1000,
    unit_price_bonus: 1000,
    category_id: 2,
    volume_m3: null,
    ...partial
  };
}

describe("computePolkiGridDerived auto-bonus", () => {
  it("does not treat empty preview totals as суммарно 0 when qty entered", () => {
    const d = computePolkiGridDerived({
      isPolkiSheet: true,
      polkiUsesAutoBonus: true,
      polkiRowsAll: [row({ pair_key: "a", product_id: 182 })],
      polkiTotalQty: { a: "3" },
      polkiBonusToBalance: {},
      polkiBonusCash: {},
      polkiBonusCashQty: {},
      polkiBonusGoodsQty: {},
      polkiAutoBonusExplicitByPairKey: {},
      autoBonusTotals: { paid_qty: 0, bonus_qty: 0 },
      autoBonusRefundAmount: "0"
    });
    expect(d.polkiSelectedLinesCount).toBe(1);
    expect(d.polkiTotalReturnQtySum).toBeGreaterThan(0);
  });

  it("uses preview totals when server returned paid+bonus", () => {
    const d = computePolkiGridDerived({
      isPolkiSheet: true,
      polkiUsesAutoBonus: true,
      polkiRowsAll: [row({ pair_key: "a", product_id: 182 })],
      polkiTotalQty: { a: "3" },
      polkiBonusToBalance: {},
      polkiBonusCash: {},
      polkiBonusCashQty: {},
      polkiBonusGoodsQty: {},
      polkiAutoBonusExplicitByPairKey: { a: { paid: 2, bonus: 1 } },
      autoBonusTotals: { paid_qty: 2, bonus_qty: 1 },
      autoBonusRefundAmount: "2000"
    });
    expect(d.polkiTotalReturnQtySum).toBe(3);
    expect(d.polkiEstimatedSum).toBe(2000);
  });
});
