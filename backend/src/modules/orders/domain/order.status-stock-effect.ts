/**
 * Складской эффект смены статуса заказа (ADR-007).
 * `new→confirmed` — consume; `confirmed→new` — unconsume (снова в резерв).
 */

const STOCK_CONSUMED_STATUSES = new Set([
  "confirmed",
  "picking",
  "delivering",
  "delivered"
]);

export type OrderStatusStockEffect =
  | "consume"
  | "release"
  | "restore_qty"
  | "reserve"
  | "unconsume"
  | "none";

export function orderStatusStockEffect(from: string, to: string): OrderStatusStockEffect {
  if (to === "confirmed" && from === "new") return "consume";
  if (to === "cancelled") {
    return STOCK_CONSUMED_STATUSES.has(from) ? "restore_qty" : "release";
  }
  if (from === "cancelled" && to === "new") return "reserve";
  // confirmed→new: откат consume → qty+reserved снова (в цепочке reverse только confirmed→new)
  if (to === "new" && STOCK_CONSUMED_STATUSES.has(from)) return "unconsume";
  return "none";
}
