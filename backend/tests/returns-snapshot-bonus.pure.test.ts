import { describe, expect, it } from "vitest";
import {
  capSnapshotReturnSplit,
  orderBonusReturnUsesSnapshot,
  resolveCreatePeriodSnapshotBonus
} from "../src/modules/returns/returns-snapshot-bonus.pure";

describe("orderBonusReturnUsesSnapshot", () => {
  it("SalesDoc import: bonus bor, qoida snapshot bo‘sh — shartsiz", () => {
    expect(
      orderBonusReturnUsesSnapshot({
        appliedAutoBonusRuleIds: [],
        appliedBonusRulesSnapshot: [],
        hasBonusLines: true
      })
    ).toBe(true);
  });

  it("qoida qo‘llangan zakazda auto reverse qoladi", () => {
    expect(
      orderBonusReturnUsesSnapshot({
        appliedAutoBonusRuleIds: [12],
        appliedBonusRulesSnapshot: [{ id: 12 }],
        hasBonusLines: true
      })
    ).toBe(false);
  });

  it("bonus qatori yo‘q — snapshot split shart emas", () => {
    expect(
      orderBonusReturnUsesSnapshot({
        appliedAutoBonusRuleIds: [],
        appliedBonusRulesSnapshot: [],
        hasBonusLines: false
      })
    ).toBe(false);
  });
});

describe("capSnapshotReturnSplit", () => {
  it("savdo va bonus alohida; jami qoldiqdan oshmaydi", () => {
    expect(
      capSnapshotReturnSplit({
        paidQty: 4,
        bonusQty: 3,
        remainingPaid: 10,
        remainingBonus: 5,
        remainingTotal: 12
      })
    ).toEqual({ paid: 4, bonus: 3 });
  });

  it("jami 12 dan oshsa bonus kesiladi", () => {
    expect(
      capSnapshotReturnSplit({
        paidQty: 10,
        bonusQty: 5,
        remainingPaid: 10,
        remainingBonus: 5,
        remainingTotal: 12
      })
    ).toEqual({ paid: 10, bonus: 2 });
  });
});

describe("resolveCreatePeriodSnapshotBonus", () => {
  it("po zakaz: faqat shu zakaz snapshot", () => {
    expect(
      resolveCreatePeriodSnapshotBonus({
        orderId: 9,
        orderSnapshot: true,
        periodSnapshot: false
      })
    ).toBe(true);
  });

  it("erkin polki: davrdagi zakazlar hammasi snapshot", () => {
    expect(
      resolveCreatePeriodSnapshotBonus({
        orderId: null,
        orderSnapshot: false,
        periodSnapshot: true
      })
    ).toBe(true);
    expect(
      resolveCreatePeriodSnapshotBonus({
        orderId: undefined,
        orderSnapshot: true,
        periodSnapshot: false
      })
    ).toBe(false);
  });
});
