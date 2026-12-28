import type { PrismaClient } from "@prisma/client";
import { planMissingDeliveryLogs } from "./salesdoc-delivery-logs.pure";

const TENANT = 1;

/** Yetkazilgan import zakaziga jo‘natish/yetkazish jurnalini zakaz sanasi bilan yozadi. */
export async function ensureOrderDeliveryLogs(db: PrismaClient, orderIds?: number[]): Promise<number> {
  const orders = await db.order.findMany({
    where: {
      tenant_id: TENANT,
      status: { in: ["delivered", "returned", "delivering", "shipped"] },
      ...(orderIds && orderIds.length > 0 ? { id: { in: orderIds } } : {})
    },
    select: { id: true, status: true, created_at: true }
  });
  if (orders.length === 0) return 0;
  const ids = orders.map((order) => order.id);
  const haveDelivering = new Set<number>();
  const haveDelivered = new Set<number>();
  for (let i = 0; i < ids.length; i += 2000) {
    const chunk = ids.slice(i, i + 2000);
    const rows = await db.orderStatusLog.findMany({
      where: { order_id: { in: chunk }, to_status: { in: ["delivering", "delivered"] } },
      select: { order_id: true, to_status: true }
    });
    for (const row of rows) {
      if (row.to_status === "delivering") haveDelivering.add(row.order_id);
      if (row.to_status === "delivered") haveDelivered.add(row.order_id);
    }
  }
  const plan = planMissingDeliveryLogs(
    orders.map((order) => ({
      id: order.id,
      status: order.status,
      createdAt: order.created_at,
      hasDelivering: haveDelivering.has(order.id),
      hasDelivered: haveDelivered.has(order.id)
    }))
  );
  let inserted = 0;
  for (let i = 0; i < plan.length; i += 800) {
    const res = await db.orderStatusLog.createMany({
      data: plan.slice(i, i + 800).map((row) => ({
        order_id: row.orderId,
        from_status: row.fromStatus,
        to_status: row.toStatus,
        created_at: row.at
      }))
    });
    inserted += res.count;
  }
  return inserted;
}
