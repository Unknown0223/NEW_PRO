import type { loadSalesDoc } from "./salesdoc-andijon-load";

export type MarkedOrderAgg = {
  date: string;
  dateLoad: string;
  dateDeliver: string;
  clientId: string;
  sum: number;
  priceTypeId: string;
  priceAbs: number;
  comment: string;
  forceReturn: boolean;
  lines: { productId: string; qty: number; sum: number }[];
  staffLines: { agentId?: string; expId?: string }[];
};

export function buildMarkedOrderAggregates(
  data: ReturnType<typeof loadSalesDoc>,
  dealerId: string
): { orders: Map<string, MarkedOrderAgg>; defectSum: Map<string, number> } {
  const defectSum = new Map<string, number>();
  for (const r of data.returns) {
    if (r.dealerId !== dealerId || !r.orderId) continue;
    defectSum.set(r.orderId, (defectSum.get(r.orderId) ?? 0) + r.sum);
  }
  const orders = new Map<string, MarkedOrderAgg>();
  for (const line of data.lines) {
    if (!line.orderId || !line.date) continue;
    let o = orders.get(line.orderId);
    if (!o) {
      o = {
        date: line.date,
        dateLoad: "",
        dateDeliver: "",
        clientId: line.clientId,
        sum: 0,
        priceTypeId: "",
        priceAbs: 0,
        comment: line.comment,
        forceReturn: false,
        lines: [],
        staffLines: []
      };
      orders.set(line.orderId, o);
    }
    o.sum += line.sum;
    if (line.dateLoad) o.dateLoad = o.dateLoad || line.dateLoad;
    if (line.dateDeliver) o.dateDeliver = o.dateDeliver || line.dateDeliver;
    if (line.priceTypeId && Math.abs(line.sum) >= o.priceAbs) {
      o.priceTypeId = line.priceTypeId;
      o.priceAbs = Math.abs(line.sum);
    }
    o.lines.push({ productId: line.productId, qty: line.qty, sum: line.sum });
    o.staffLines.push({ agentId: line.agentId, expId: line.expId });
  }
  for (const r of data.returns) {
    if (r.dealerId !== dealerId || !r.orderId || orders.has(r.orderId)) continue;
    orders.set(r.orderId, {
      date: "",
      dateLoad: "",
      dateDeliver: "",
      clientId: "",
      sum: r.sum,
      priceTypeId: "",
      priceAbs: 0,
      comment: "Возврат с полки",
      forceReturn: true,
      lines: [{ productId: r.productId, qty: r.qty, sum: r.sum }],
      staffLines: []
    });
  }
  for (const o of orders.values()) {
    if (o.sum >= 0) continue;
    o.sum = -o.sum;
    o.forceReturn = true;
    o.comment = o.comment || "Возврат с полки";
    for (const line of o.lines) {
      line.sum = -line.sum;
      if (line.qty < 0) line.qty = -line.qty;
    }
  }
  return { orders, defectSum };
}

export function isMarkedFullReturn(defectSum: Map<string, number>, sdId: string, sum: number): boolean {
  return sum > 0 && (defectSum.get(sdId) ?? 0) + 0.5 >= sum;
}
