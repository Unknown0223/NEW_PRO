import { describe, expect, it } from "vitest";
import { normalizeOrderBonusSumMoney } from "../src/modules/orders/domain/order.bonus-sum.pure";

describe("normalizeOrderBonusSumMoney", () => {
  it("import bonus_sum dona bo'lib qolgan bo'lsa pulni 0 qiladi", () => {
    expect(
      normalizeOrderBonusSumMoney({
        bonusSum: "7",
        bonusQty: "7",
        bonusLineTotal: "0"
      })
    ).toBe("0");
  });

  it("haqiqiy bonus pulini o'zgartirmaydi", () => {
    expect(
      normalizeOrderBonusSumMoney({
        bonusSum: "672000",
        bonusQty: "7",
        bonusLineTotal: "0"
      })
    ).toBe("672000");
  });

  it("bonus qatorida pul bo'lsa shu summani oladi", () => {
    expect(
      normalizeOrderBonusSumMoney({
        bonusSum: "7",
        bonusQty: "7",
        bonusLineTotal: "672000"
      })
    ).toBe("672000");
  });
});
