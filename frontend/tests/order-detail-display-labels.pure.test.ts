import { describe, expect, it } from "vitest";
import {
  buildOrderSummaryProductRows,
  orderDetailAgentName,
  orderDetailBonusModeLabel,
  orderDetailDiscountModeLabel,
  orderDetailPriceTypeName
} from "@/lib/order-detail-display-labels";

describe("orderDetailDisplayLabels", () => {
  it("tip narx — katalog nomi, kod/id emas", () => {
    expect(
      orderDetailPriceTypeName(
        { price_type: "retail" },
        [{ code: "retail", name: "Bonus narx", active: true }]
      )
    ).toBe("Bonus narx");
    expect(
      orderDetailPriceTypeName(
        { price_type: "1", payment_method_label: "NAQD PUL" },
        [{ id: "1", code: "NAQD", name: "NAQD PUL", active: true }]
      )
    ).toBe("NAQD PUL");
    expect(
      orderDetailPriceTypeName({ price_type: "1", payment_method_label: "Наличные" }, [])
    ).toBe("Наличные");
  });

  it("skidka — Авто / Ручной / Без скидки", () => {
    expect(orderDetailDiscountModeLabel({ discount_sum: "0" })).toBe("Без скидки");
    expect(orderDetailDiscountModeLabel({ discount_sum: "1000" })).toBe("Авто");
    expect(
      orderDetailDiscountModeLabel({
        discount_sum: "0",
        discount_alert: "not_applied"
      })
    ).toBe("Без скидки");
    expect(
      orderDetailDiscountModeLabel({
        discount_sum: "0",
        items: [{ is_bonus: false, discount_pct: "5" }]
      })
    ).toBe("Ручной");
  });

  it("bonus — Авто / Ручной / Без бонуса", () => {
    expect(orderDetailBonusModeLabel({ apply_bonus: false, bonus_sum: "0" })).toBe("Без бонуса");
    expect(
      orderDetailBonusModeLabel({
        apply_bonus: true,
        applied_bonus_rules_snapshot: [{ name: "4+1 LALAKU", type: "qty" }]
      })
    ).toBe("Авто");
    expect(
      orderDetailBonusModeLabel({
        apply_bonus: false,
        items: [{ is_bonus: true, discount_pct: null }]
      })
    ).toBe("Ручной");
  });

  it("agent — faqat nom, kodsiz", () => {
    expect(
      orderDetailAgentName({ agent_code: "SA008", agent_name: "AHMAD", agent_display: "X" })
    ).toBe("AHMAD");
  });

  it("итог — mahsulot qatori bo‘yicha birlashtiradi", () => {
    expect(
      buildOrderSummaryProductRows([
        { product_id: 1, name: "A", qty: "2", total: "100", is_bonus: false },
        { product_id: 1, name: "A", qty: "3", total: "150", is_bonus: false },
        { product_id: 2, name: "B", qty: "1", total: "50", is_bonus: false },
        { product_id: 9, name: "Gift", qty: "1", total: "0", is_bonus: true }
      ])
    ).toEqual([
      { key: "p:1", productId: 1, name: "A", qty: 5, total: 250 },
      { key: "p:2", productId: 2, name: "B", qty: 1, total: 50 }
    ]);
  });
});
