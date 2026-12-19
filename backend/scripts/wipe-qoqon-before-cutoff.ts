/**
 * Qoqon omborida cutoff dan OLDINGI zakaz/to‘lovni o‘chiradi.
 * Cutoff va undan keyingi (dekabr jonli) hujjatlar saqlanadi. Mijoz o‘chirilmaydi.
 *
 * npx tsx scripts/wipe-qoqon-before-cutoff.ts [--cutoff 2026-12-01] [--apply] [--allow-prod]
 */
import { prisma } from "../src/config/database";
import {
  ANDIJON_LIVE_CUTOFF_DEFAULT,
  shouldPreserveAndijonOrder,
  shouldWipeAndijonOrder,
  shouldWipeAndijonPayment
} from "./lib/andijon-live-cutoff.pure";

const TENANT = 1;

function tashkentDay(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
}

function assertDbTarget(allowProd: boolean) {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) {
    throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  }
  if (!local && allowProd && process.env.QOQON_PROD_APPLY !== "1") {
    throw new Error("prod uchun QOQON_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  const cutIx = args.indexOf("--cutoff");
  const cutoff =
    cutIx >= 0 && args[cutIx + 1] ? args[cutIx + 1]! : ANDIJON_LIVE_CUTOFF_DEFAULT;
  const target = assertDbTarget(allowProd);

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true, name: true }
  });
  if (!wh) throw new Error("Qoqon ombori (f5-WH) yo‘q");

  const desks = await prisma.cashDesk.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { name: { contains: "Qoqon", mode: "insensitive" } },
        { name: { contains: "Kokand", mode: "insensitive" } },
        { name: { contains: "Коканд", mode: "insensitive" } },
        { code: { startsWith: "QQ" } },
        { code: { startsWith: "f5" } }
      ]
    },
    select: { id: true }
  });
  const deskIds = desks.map((d) => d.id);

  const orders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, number: true, created_at: true, total_sum: true }
  });

  const wipeOrderIds: number[] = [];
  const keepOrderIds: number[] = [];
  for (const o of orders) {
    const day = tashkentDay(o.created_at);
    if (shouldWipeAndijonOrder({ number: o.number, createdAtDay: day, cutoff })) {
      wipeOrderIds.push(o.id);
    } else if (shouldPreserveAndijonOrder({ number: o.number, createdAtDay: day, cutoff })) {
      keepOrderIds.push(o.id);
    } else {
      keepOrderIds.push(o.id);
    }
  }

  const clientIds = (
    await prisma.client.findMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id },
      select: { id: true }
    })
  ).map((c) => c.id);

  const payments = await prisma.payment.findMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      OR: [
        ...(deskIds.length ? [{ cash_desk_id: { in: deskIds } }] : []),
        { client_id: { in: clientIds } },
        { order_id: { in: wipeOrderIds } }
      ]
    },
    select: {
      id: true,
      number: true,
      paid_at: true,
      created_at: true,
      amount: true,
      client_id: true
    }
  });

  const wipePayIds: number[] = [];
  const keepPayIds: number[] = [];
  for (const p of payments) {
    if (
      shouldWipeAndijonPayment({
        paidAtDay: tashkentDay(p.paid_at),
        createdAtDay: tashkentDay(p.created_at),
        cutoff
      })
    ) {
      wipePayIds.push(p.id);
    } else {
      keepPayIds.push(p.id);
    }
  }

  const summary = {
    target,
    cutoff,
    apply,
    warehouse: wh,
    ordersTotal: orders.length,
    ordersWipe: wipeOrderIds.length,
    ordersKeep: keepOrderIds.length,
    paymentsConsidered: payments.length,
    paymentsWipe: wipePayIds.length,
    paymentsKeep: keepPayIds.length,
    keepOrderSamples: orders
      .filter((o) => keepOrderIds.includes(o.id))
      .slice(0, 8)
      .map((o) => ({ number: o.number, day: tashkentDay(o.created_at), sum: String(o.total_sum) })),
    keepPaySamples: payments
      .filter((p) => keepPayIds.includes(p.id))
      .slice(0, 8)
      .map((p) => ({
        number: p.number,
        paid: tashkentDay(p.paid_at),
        amount: String(p.amount)
      }))
  };
  console.log(JSON.stringify(summary, null, 2));

  if (!apply) {
    console.log(JSON.stringify({ dry: true, hint: "yozish uchun --apply" }));
    return;
  }

  for (let i = 0; i < wipePayIds.length; i += 400) {
    const chunk = wipePayIds.slice(i, i + 400);
    if (!chunk.length) continue;
    await prisma.paymentAllocation.deleteMany({ where: { payment_id: { in: chunk } } });
    await prisma.payment.deleteMany({ where: { id: { in: chunk } } });
  }

  for (let i = 0; i < wipeOrderIds.length; i += 400) {
    const chunk = wipeOrderIds.slice(i, i + 400);
    if (!chunk.length) continue;
    await prisma.paymentAllocation.deleteMany({ where: { order_id: { in: chunk } } });
    if (keepPayIds.length) {
      await prisma.payment.updateMany({
        where: { order_id: { in: chunk }, id: { in: keepPayIds } },
        data: { order_id: null }
      });
    }
    await prisma.orderItem.deleteMany({ where: { order_id: { in: chunk } } });
    await prisma.orderStatusLog.deleteMany({ where: { order_id: { in: chunk } } });
    await prisma.orderChangeLog.deleteMany({ where: { order_id: { in: chunk } } });
    await prisma.salesReturn.deleteMany({
      where: { tenant_id: TENANT, order_id: { in: chunk } }
    });
    await prisma.order.deleteMany({ where: { id: { in: chunk } } });
  }

  console.log(
    JSON.stringify({
      applied: true,
      deletedOrders: wipeOrderIds.length,
      deletedPayments: wipePayIds.length,
      keptOrders: keepOrderIds.length,
      keptPayments: keepPayIds.length
    })
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
