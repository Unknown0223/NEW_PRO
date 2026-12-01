import { describe, expect, it } from "vitest";
import {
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

  it("skidka — Авто / Без скидки", () => {
    expect(orderDetailDiscountModeLabel({ discount_sum: "0" })).toBe("Без скидки");
    expect(orderDetailDiscountModeLabel({ discount_sum: "1000" })).toBe("Авто");
  });

  it("bonus — qoida nomi yoki Без бонуса", () => {
    expect(orderDetailBonusModeLabel({ apply_bonus: false, bonus_sum: "0" })).toBe("Без бонуса");
    expect(
      orderDetailBonusModeLabel({
        apply_bonus: true,
        applied_bonus_rules_snapshot: [{ name: "4+1 LALAKU" }]
      })
    ).toBe("4+1 LALAKU");
  });

  it("agent — faqat nom, kodsiz", () => {
    expect(
      orderDetailAgentName({ agent_code: "SA008", agent_name: "AHMAD", agent_display: "X" })
    ).toBe("AHMAD");
  });
});
