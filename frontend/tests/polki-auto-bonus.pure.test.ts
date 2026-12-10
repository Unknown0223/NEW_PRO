import { describe, expect, it } from "vitest";
import {
  buildPolkiAutoBonusPreviewLines,
  isPolkiAutoBonusPreviewReady,
  polkiBonusCellPhase
} from "../components/orders/order-create/hooks/polki-auto-bonus.pure";
import type { PolkiPairRowModel } from "../components/orders/order-create/types";

function row(partial: Partial<PolkiPairRowModel> & Pick<PolkiPairRowModel, "pair_key" | "product_id">): PolkiPairRowModel {
  return {
    name: "X",
    sku: "x",
    max_paid: 10,
    max_bonus: 2,
    unit_price_paid: 100,
    unit_price_bonus: 100,
    category_id: 1,
    ...partial
  } as PolkiPairRowModel;
}

describe("buildPolkiAutoBonusPreviewLines", () => {
  it("aggregates qty across all rows (not only visible tab)", () => {
    const rows = [
      row({ pair_key: "a", product_id: 1, max_paid: 5, max_bonus: 1 }),
      row({ pair_key: "b", product_id: 2, max_paid: 5, max_bonus: 0 })
    ];
    expect(
      buildPolkiAutoBonusPreviewLines(rows, { a: "3", b: "2" })
    ).toEqual([
      { product_id: 1, return_qty: 3 },
      { product_id: 2, return_qty: 2 }
    ]);
  });
});

describe("isPolkiAutoBonusPreviewReady", () => {
  it("ready when response arrived even with empty lines", () => {
    expect(
      isPolkiAutoBonusPreviewReady({
        canPreview: true,
        isFetching: false,
        isError: false,
        hasResponse: true
      })
    ).toBe(true);
  });

  it("not ready while fetching", () => {
    expect(
      isPolkiAutoBonusPreviewReady({
        canPreview: true,
        isFetching: true,
        isError: false,
        hasResponse: true
      })
    ).toBe(false);
  });
});

describe("polkiBonusCellPhase", () => {
  it("does not stay pending forever without a line", () => {
    expect(
      polkiBonusCellPhase({
        totalQty: 3,
        previewPending: false,
        previewError: false,
        hasExplicitOrLine: false
      })
    ).toBe("empty");
  });

  it("pending only while fetching", () => {
    expect(
      polkiBonusCellPhase({
        totalQty: 3,
        previewPending: true,
        previewError: false,
        hasExplicitOrLine: false
      })
    ).toBe("pending");
  });
});
