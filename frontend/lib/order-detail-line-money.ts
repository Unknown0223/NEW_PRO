import type { OrderItemRow } from "@/components/orders/order-detail-view";
import { displayLineTotal, parseOrderItemNum } from "@/components/orders/orders-list/order-items-grouping";

/** Net qator uchun gross / skidka summasi / net (shablon ustunlari). */
export function orderDetailLineMoney(
  item: OrderItemRow,
  orderPct: number
): { gross: number; discountAmount: number; net: number; pct: number } {
  if (item.is_bonus) {
    return { gross: 0, discountAmount: 0, net: 0, pct: 0 };
  }
  const linePct = parseOrderItemNum(item.discount_pct);
  const pct = linePct > 0 ? linePct : orderPct > 0 ? orderPct : 0;
  const net = displayLineTotal(item);
  const qty = parseOrderItemNum(item.qty);
  const price = parseOrderItemNum(item.price);
  const grossFromPrice = qty * price;
  let gross = net;
  if (pct > 0 && pct < 100) {
    // Net saqlangan bo‘lsa gross ni foizdan tiklaymiz
    gross = net / (1 - pct / 100);
  } else if (grossFromPrice > net + 0.01) {
    gross = grossFromPrice;
  }
  const discountAmount = Math.max(0, gross - net);
  return { gross, discountAmount, net, pct };
}
