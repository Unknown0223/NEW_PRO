import { describe, expect, it } from "vitest";
import {
  capSnapshotReturnSplit,
  snapshotBonusProductOptions
} from "../components/orders/order-create/polki-snapshot-bonus.pure";

describe("capSnapshotReturnSplit", () => {
  it("keeps operator paid and bonus when within remaining total", () => {
    expect(
      capSnapshotReturnSplit({
        paidQty: 3,
        bonusQty: 2,
        remainingPaid: 5,
        remainingBonus: 2,
        remainingTotal: 7
      })
    ).toEqual({ paid: 3, bonus: 2 });
  });

  it("does not let paid+bonus exceed remaining total", () => {
    expect(
      capSnapshotReturnSplit({
        paidQty: 6,
        bonusQty: 4,
        remainingPaid: 5,
        remainingBonus: 2,
        remainingTotal: 7
      })
    ).toEqual({ paid: 5, bonus: 2 });
  });
});

describe("snapshotBonusProductOptions", () => {
  it("opens every catalog product for bonus return", () => {
    const opts = snapshotBonusProductOptions(10, "Cola", [
      { id: 10, name: "Cola" },
      { id: 11, name: "Fanta" },
      { id: 12, name: "Sprite" }
    ]);
    expect(opts.map((o) => o.id)).toEqual([10, 11, 12]);
  });
});
