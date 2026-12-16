export type DeliveryLogOrder = {
  id: number;
  status: string;
  createdAt: Date;
  hasDelivering: boolean;
  hasDelivered: boolean;
};

export type DeliveryLogInsert = {
  orderId: number;
  fromStatus: "new" | "delivering";
  toStatus: "delivering" | "delivered";
  at: Date;
};

const SHIPPED_STATUSES = new Set(["delivered", "returned", "delivering", "shipped"]);
const DELIVERED_STATUSES = new Set(["delivered", "returned"]);

/**
 * Import zakaz statusi yetkazilgan, lekin jurnal yo‘q.
 * Hisobot «sana jo‘natish/yetkazish» shu jurnalni o‘qiydi — sana zakazning o‘z sanasi.
 */
export function planMissingDeliveryLogs(orders: DeliveryLogOrder[]): DeliveryLogInsert[] {
  const out: DeliveryLogInsert[] = [];
  for (const order of orders) {
    const status = order.status.trim().toLowerCase();
    if (SHIPPED_STATUSES.has(status) && !order.hasDelivering) {
      out.push({
        orderId: order.id,
        fromStatus: "new",
        toStatus: "delivering",
        at: order.createdAt
      });
    }
    if (DELIVERED_STATUSES.has(status) && !order.hasDelivered) {
      out.push({
        orderId: order.id,
        fromStatus: "delivering",
        toStatus: "delivered",
        at: order.createdAt
      });
    }
  }
  return out;
}
