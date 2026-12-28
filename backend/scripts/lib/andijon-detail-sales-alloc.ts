/** Andijon to‘lovlarini zakazlarga taqsimlash (payment_allocations). */
import { Prisma, type PrismaClient } from "@prisma/client";

const TENANT = 1;

export type AllocStats = {
  linkedWritten: number;
  fifoWritten: number;
  returnsRepaired: number;
  returnLines: number;
  skippedLinkedNoOrder: number;
};

function n(v: Prisma.Decimal | number | string | null | undefined): number {
  const x = Number(v ?? 0);
  return Number.isFinite(x) ? x : 0;
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Vozvrat zakazlariga Excel qatorlarini yozish (bo‘sh bo‘lsa). */
export async function repairAndijonReturnOrders(
  prisma: PrismaClient,
  orders: Map<
    string,
    {
      number: string;
      orderType: "order" | "return";
      totalSum: number;
      lines: Array<{
        productSellCode: string;
        qty: number;
        sum: number;
        isBonus: boolean;
      }>;
    }
  >,
  productBySell: Map<string, number>,
  warehouseId: number
): Promise<{ returnsRepaired: number; returnLines: number }> {
  const returns = [...orders.values()].filter((o) => o.orderType === "return" && o.lines.length > 0);
  let returnsRepaired = 0;
  let returnLines = 0;
  for (const o of returns) {
    const row = await prisma.order.findFirst({
      where: { tenant_id: TENANT, warehouse_id: warehouseId, number: o.number },
      select: { id: true, total_sum: true, _count: { select: { items: true } } }
    });
    if (!row) continue;
    if (row._count.items === 0) {
      const items: Prisma.OrderItemCreateManyInput[] = [];
      for (const line of o.lines) {
        const pid = productBySell.get(line.productSellCode);
        if (!pid || line.qty === 0) continue;
        items.push({
          order_id: row.id,
          product_id: pid,
          qty: line.qty,
          price: line.isBonus ? 0 : round2(line.sum / line.qty),
          total: round2(line.sum),
          is_bonus: line.isBonus
        });
      }
      if (items.length) {
        await prisma.orderItem.createMany({ data: items, skipDuplicates: true });
        returnLines += items.length;
      }
    }
    if (n(row.total_sum) === 0 && o.totalSum > 0) {
      await prisma.order.update({
        where: { id: row.id },
        data: { total_sum: round2(o.totalSum) }
      });
      returnsRepaired += 1;
    } else if (row._count.items === 0 && o.totalSum > 0) {
      returnsRepaired += 1;
    }
  }
  return { returnsRepaired, returnLines };
}

/**
 * 1) order_id bog‘langan to‘lov → shu zakazga (return ham).
 * 2) Qolgan summa → mijozning delivered order lari bo‘yicha FIFO.
 */
export async function applyAndijonDetailAllocations(
  prisma: PrismaClient,
  warehouseId: number,
  opts: { dryRun?: boolean } = {}
): Promise<AllocStats> {
  const dry = Boolean(opts.dryRun);
  const stats: AllocStats = {
    linkedWritten: 0,
    fifoWritten: 0,
    returnsRepaired: 0,
    returnLines: 0,
    skippedLinkedNoOrder: 0
  };

  const fromWh = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: warehouseId },
    select: { id: true }
  });
  const fromOrders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: warehouseId },
    distinct: ["client_id"],
    select: { client_id: true }
  });
  const clientIds = [
    ...new Set([...fromWh.map((c) => c.id), ...fromOrders.map((o) => o.client_id)])
  ];
  if (!clientIds.length) return stats;

  const existingAlloc = await prisma.paymentAllocation.groupBy({
    by: ["payment_id"],
    where: { tenant_id: TENANT },
    _sum: { amount: true }
  });
  const usedByPay = new Map<number, number>();
  for (const a of existingAlloc) {
    usedByPay.set(a.payment_id, n(a._sum.amount));
  }
  const usedByOrder = new Map<number, number>();
  const existingByOrder = await prisma.paymentAllocation.groupBy({
    by: ["order_id"],
    where: { tenant_id: TENANT },
    _sum: { amount: true }
  });
  for (const a of existingByOrder) {
    usedByOrder.set(a.order_id, n(a._sum.amount));
  }

  const fresh: { tenant_id: number; payment_id: number; order_id: number; amount: number }[] = [];

  const linked = await prisma.payment.findMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      entry_kind: "payment",
      order_id: { not: null },
      client_id: { in: clientIds },
      amount: { gt: 0 }
    },
    select: { id: true, amount: true, order_id: true }
  });
  const linkedOrderIds = [
    ...new Set(linked.map((p) => p.order_id!).filter((id) => id > 0))
  ];
  const linkedOrders = linkedOrderIds.length
    ? await prisma.order.findMany({
        where: { tenant_id: TENANT, id: { in: linkedOrderIds } },
        select: { id: true, total_sum: true, order_type: true }
      })
    : [];
  const orderMeta = new Map(linkedOrders.map((o) => [o.id, o]));

  for (const p of linked) {
    const oid = p.order_id!;
    const left = round2(n(p.amount) - (usedByPay.get(p.id) ?? 0));
    if (left < 0.01) continue;
    const order = orderMeta.get(oid);
    if (!order) {
      stats.skippedLinkedNoOrder += 1;
      continue;
    }
    let room = round2(n(order.total_sum) - (usedByOrder.get(oid) ?? 0));
    // Vozvrat total hali 0 bo‘lsa ham bog‘langan to‘lovni ko‘rsatish.
    if (room < 0.01 && order.order_type === "return") room = left;
    if (room < 0.01) continue;
    const amount = round2(Math.min(left, room));
    if (amount < 0.01) continue;
    fresh.push({ tenant_id: TENANT, payment_id: p.id, order_id: oid, amount });
    usedByPay.set(p.id, (usedByPay.get(p.id) ?? 0) + amount);
    usedByOrder.set(oid, (usedByOrder.get(oid) ?? 0) + amount);
    stats.linkedWritten += 1;
  }

  const openOrders = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: warehouseId,
      order_type: "order",
      status: "delivered",
      total_sum: { gt: 0 },
      client_id: { in: clientIds }
    },
    select: { id: true, client_id: true, total_sum: true, created_at: true },
    orderBy: [{ client_id: "asc" }, { created_at: "asc" }, { id: "asc" }]
  });

  const pays = await prisma.payment.findMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      entry_kind: "payment",
      client_id: { in: clientIds },
      amount: { gt: 0 }
    },
    select: { id: true, client_id: true, amount: true, paid_at: true },
    orderBy: [{ client_id: "asc" }, { paid_at: "asc" }, { id: "asc" }]
  });

  const ordersByClient = new Map<number, typeof openOrders>();
  for (const o of openOrders) {
    const list = ordersByClient.get(o.client_id) ?? [];
    list.push(o);
    ordersByClient.set(o.client_id, list);
  }
  const paysByClient = new Map<number, typeof pays>();
  for (const p of pays) {
    const list = paysByClient.get(p.client_id) ?? [];
    list.push(p);
    paysByClient.set(p.client_id, list);
  }

  for (const [clientId, clientOrders] of ordersByClient) {
    const clientPays = paysByClient.get(clientId) ?? [];
    let pi = 0;
    for (const order of clientOrders) {
      let room = round2(n(order.total_sum) - (usedByOrder.get(order.id) ?? 0));
      while (room >= 0.01 && pi < clientPays.length) {
        const pay = clientPays[pi];
        const left = round2(n(pay.amount) - (usedByPay.get(pay.id) ?? 0));
        if (left < 0.01) {
          pi += 1;
          continue;
        }
        const take = round2(Math.min(room, left));
        if (take >= 0.01) {
          fresh.push({
            tenant_id: TENANT,
            payment_id: pay.id,
            order_id: order.id,
            amount: take
          });
          usedByPay.set(pay.id, (usedByPay.get(pay.id) ?? 0) + take);
          usedByOrder.set(order.id, (usedByOrder.get(order.id) ?? 0) + take);
          room = round2(room - take);
          stats.fifoWritten += 1;
        }
      }
    }
  }

  if (!dry && fresh.length) {
    for (let i = 0; i < fresh.length; i += 500) {
      await prisma.paymentAllocation.createMany({
        data: fresh.slice(i, i + 500),
        skipDuplicates: true
      });
    }
  } else if (dry) {
    // dry: faqat hisob
  }

  return stats;
}
