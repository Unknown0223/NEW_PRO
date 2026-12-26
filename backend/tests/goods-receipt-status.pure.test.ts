import { describe, expect, it } from "vitest";
import {
  canTransitionGoodsReceiptStatus,
  goodsReceiptStatusNeedsStockApply,
  goodsReceiptStatusNeedsStockReverse,
  isGoodsReceiptStatusRestore
} from "../src/modules/stock/goods-receipt-status.pure";

describe("goods receipt status transitions", () => {
  it("allows reopening cancelled receipt to draft (bonus-like)", () => {
    expect(canTransitionGoodsReceiptStatus("cancelled", "draft")).toBe(true);
    expect(isGoodsReceiptStatusRestore("cancelled", "draft")).toBe(true);
    expect(goodsReceiptStatusNeedsStockApply("cancelled", "draft")).toBe(false);
    expect(goodsReceiptStatusNeedsStockReverse("cancelled", "draft")).toBe(false);
  });

  it("does not allow cancelled → posted directly", () => {
    expect(canTransitionGoodsReceiptStatus("cancelled", "posted")).toBe(false);
  });

  it("still reverses stock only on posted → cancelled", () => {
    expect(goodsReceiptStatusNeedsStockReverse("posted", "cancelled")).toBe(true);
    expect(goodsReceiptStatusNeedsStockApply("draft", "posted")).toBe(true);
  });
});
