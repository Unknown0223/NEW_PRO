/**
 * Lokal: savdo/to‘lov/mijozni o‘chiradi; mahsulot + narx qoladi.
 * Andijon (001) va ixtiyoriy boshqa omborlar.
 *
 * npx tsx scripts/wipe-local-keep-products.ts --apply [--wh 001] [--wh f2-WH]
 */
import { prisma } from "../src/config/database";

const TENANT = 1;

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function wipeWarehouse(code: string) {
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code },
    select: { id: true, name: true, code: true }
  });
  if (!wh) return { code, missing: true as const };

  const desks = await prisma.cashDesk.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { name: { contains: wh.name ?? code, mode: "insensitive" } },
        ...(code === "001" ? [{ name: { contains: "Andijon", mode: "insensitive" as const } }] : []),
        ...(code === "f2-WH"
          ? [{ name: { contains: "Namangan", mode: "insensitive" as const } }]
          : []),
        ...(code === "f5-WH"
          ? [{ name: { contains: "Qoqon", mode: "insensitive" as const } }]
          : [])
      ]
    },
    select: { id: true }
  });
  const deskIds = desks.map((d) => d.id);

  const orderIds = (
    await prisma.order.findMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id },
      select: { id: true }
    })
  ).map((o) => o.id);

  const clientIds = (
    await prisma.client.findMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id },
      select: { id: true }
    })
  ).map((c) => c.id);

  const payIds = new Set<number>();
  for (let i = 0; i < orderIds.length; i += 500) {
    const chunk = orderIds.slice(i, i + 500);
    const rows = await prisma.payment.findMany({
      where: { tenant_id: TENANT, order_id: { in: chunk } },
      select: { id: true }
    });
    for (const r of rows) payIds.add(r.id);
  }
  if (deskIds.length) {
    const rows = await prisma.payment.findMany({
      where: { tenant_id: TENANT, cash_desk_id: { in: deskIds }, deleted_at: null },
      select: { id: true }
    });
    for (const r of rows) payIds.add(r.id);
  }
  for (let i = 0; i < clientIds.length; i += 500) {
    const chunk = clientIds.slice(i, i + 500);
    const rows = await prisma.payment.findMany({
      where: { tenant_id: TENANT, client_id: { in: chunk } },
      select: { id: true }
    });
    for (const r of rows) payIds.add(r.id);
  }

  const payList = [...payIds];
  let allocs = 0;
  for (let i = 0; i < payList.length; i += 400) {
    const chunk = payList.slice(i, i + 400);
    allocs += (
      await prisma.paymentAllocation.deleteMany({ where: { payment_id: { in: chunk } } })
    ).count;
  }
  for (let i = 0; i < orderIds.length; i += 400) {
    const chunk = orderIds.slice(i, i + 400);
    allocs += (
      await prisma.paymentAllocation.deleteMany({ where: { order_id: { in: chunk } } })
    ).count;
  }

  let payments = 0;
  for (let i = 0; i < payList.length; i += 400) {
    const chunk = payList.slice(i, i + 400);
    payments += (await prisma.payment.deleteMany({ where: { id: { in: chunk } } })).count;
  }

  let items = 0;
  let logs = 0;
  let changes = 0;
  for (let i = 0; i < orderIds.length; i += 400) {
    const chunk = orderIds.slice(i, i + 400);
    items += (await prisma.orderItem.deleteMany({ where: { order_id: { in: chunk } } })).count;
    logs += (await prisma.orderStatusLog.deleteMany({ where: { order_id: { in: chunk } } })).count;
    changes += (await prisma.orderChangeLog.deleteMany({ where: { order_id: { in: chunk } } })).count;
  }

  const returns = (
    await prisma.salesReturn.deleteMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id }
    })
  ).count;
  const orders = (
    await prisma.order.deleteMany({ where: { tenant_id: TENANT, warehouse_id: wh.id } })
  ).count;

  let balances = 0;
  let movements = 0;
  let assignments = 0;
  let clients = 0;
  for (let i = 0; i < clientIds.length; i += 400) {
    const chunk = clientIds.slice(i, i + 400);
    const bals = await prisma.clientBalance.findMany({
      where: { tenant_id: TENANT, client_id: { in: chunk } },
      select: { id: true }
    });
    const balIds = bals.map((b) => b.id);
    if (balIds.length) {
      movements += (
        await prisma.clientBalanceMovement.deleteMany({
          where: { client_balance_id: { in: balIds } }
        })
      ).count;
      balances += (await prisma.clientBalance.deleteMany({ where: { id: { in: balIds } } })).count;
    }
    assignments += (
      await prisma.clientAgentAssignment.deleteMany({
        where: { tenant_id: TENANT, client_id: { in: chunk } }
      })
    ).count;
    await prisma.clientPhotoReport
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    await prisma.agentVisit
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    await prisma.clientEquipment
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    await prisma.clientOpeningBalanceEntry
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    clients += (await prisma.client.deleteMany({ where: { id: { in: chunk } } })).count;
  }

  return {
    code: wh.code,
    name: wh.name,
    orders,
    items,
    payments,
    allocs,
    logs,
    changes,
    returns,
    clients,
    balances,
    movements,
    assignments
  };
}

async function main() {
  assertLocal();
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const whCodes: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--wh" && args[i + 1]) {
      whCodes.push(args[i + 1]!);
      i += 1;
    }
  }
  if (!whCodes.length) whCodes.push("001", "f2-WH");

  const productsBefore = await prisma.product.count({ where: { tenant_id: TENANT } });
  const pricesBefore = await prisma.productPrice.count({ where: { tenant_id: TENANT } }).catch(() => -1);

  if (!apply) {
    const preview = [];
    for (const code of whCodes) {
      const wh = await prisma.warehouse.findFirst({
        where: { tenant_id: TENANT, code },
        select: { id: true, name: true }
      });
      if (!wh) {
        preview.push({ code, missing: true });
        continue;
      }
      const orders = await prisma.order.count({
        where: { tenant_id: TENANT, warehouse_id: wh.id }
      });
      const clients = await prisma.client.count({
        where: { tenant_id: TENANT, warehouse_id: wh.id }
      });
      preview.push({ code, name: wh.name, orders, clients });
    }
    console.log(
      JSON.stringify(
        { dry: true, hint: "yozish uchun --apply", productsBefore, pricesBefore, preview },
        null,
        2
      )
    );
    return;
  }

  const results = [];
  for (const code of whCodes) results.push(await wipeWarehouse(code));
  const productsAfter = await prisma.product.count({ where: { tenant_id: TENANT } });
  console.log(
    JSON.stringify(
      {
        apply: true,
        productsBefore,
        productsAfter,
        pricesBefore,
        results
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
