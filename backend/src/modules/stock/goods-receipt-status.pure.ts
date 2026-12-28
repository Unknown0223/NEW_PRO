export type GoodsReceiptStatus = "draft" | "editing" | "posted" | "cancelled";

const ALLOWED: Record<GoodsReceiptStatus, ReadonlySet<GoodsReceiptStatus>> = {
  draft: new Set(["draft", "editing", "posted", "cancelled"]),
  editing: new Set(["draft", "editing", "posted", "cancelled"]),
  posted: new Set(["posted", "cancelled"]),
  // Bonus kabi: otmenni qayta ochish → draft (ombor tegilmaydi; keyin qayta Одобренный).
  cancelled: new Set(["cancelled", "draft"])
};

export function canTransitionGoodsReceiptStatus(
  from: string,
  to: string
): boolean {
  const allowed = ALLOWED[from as GoodsReceiptStatus];
  if (!allowed) return false;
  return allowed.has(to as GoodsReceiptStatus);
}

/** Posted qilib ochishda omborga kirim qo‘llanadi. */
export function goodsReceiptStatusNeedsStockApply(from: string, to: string): boolean {
  return (from === "draft" || from === "editing") && to === "posted";
}

/** Одобренный → Отменен: ombordan ayirish. */
export function goodsReceiptStatusNeedsStockReverse(from: string, to: string): boolean {
  return from === "posted" && to === "cancelled";
}

/** Otmenni qayta ochish (restore huquqi kerak). */
export function isGoodsReceiptStatusRestore(from: string, to: string): boolean {
  return from === "cancelled" && to === "draft";
}
