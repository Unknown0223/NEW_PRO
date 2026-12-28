import { describe, expect, it } from "vitest";
import { countableReturns } from "../src/modules/returns/returns-daily-waybills.pure";

const r = (id: number, status: string) => ({ id, status });

describe("countableReturns — kunlik nakladnoy yig‘indisi", () => {
  it("aralash guruhda rad etilgan (cancelled) qaytarishlar hisobdan chiqadi", () => {
    expect(
      countableReturns([r(1, "pending"), r(2, "cancelled"), r(3, "posted")]).map((x) => x.id)
    ).toEqual([1, 3]);
  });

  it("faqat cancelled bo‘lgan kun — hammasi qoladi (hujjat ko‘rinadi, status «Отклонён»)", () => {
    expect(countableReturns([r(1, "cancelled"), r(2, "cancelled")])).toHaveLength(2);
  });

  it("bo‘sh ro‘yxat → bo‘sh; tartib saqlanadi", () => {
    expect(countableReturns([])).toEqual([]);
    expect(countableReturns([r(9, "posted"), r(4, "pending")]).map((x) => x.id)).toEqual([9, 4]);
  });
});
