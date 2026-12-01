/**
 * SalesDoc «Склад-VS (…)» van-selling omborlarini o‘chiradi (buyurtma/to‘lov bilan).
 * npx tsx scripts/cleanup-salesdoc-vs-warehouses.ts
 */
import { prisma } from "../src/config/database";

const TENANT = 1;

async function main() {
  const wh = await prisma.warehouse.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { name: { contains: "Склад-VS", mode: "insensitive" } },
        { name: { contains: "Sklad-VS", mode: "insensitive" } },
        { code: { startsWith: "SD-d0_" } },
        { van_selling: true }
      ]
    },
    select: { id: true, code: true, name: true }
  });
  // Asosiy filial omborlarini (001/f2/f5) qoldiramiz
  const targets = wh.filter((w) => !["001", "f2-WH", "f5-WH"].includes(w.code ?? ""));
  console.log(JSON.stringify({ found: targets }, null, 2));

  let orders = 0;
  let items = 0;
  let payments = 0;
  for (const w of targets) {
    const orderIds = (
      await prisma.order.findMany({
        where: { tenant_id: TENANT, warehouse_id: w.id },
        select: { id: true }
      })
    ).map((o) => o.id);
    for (let i = 0; i < orderIds.length; i += 500) {
      const chunk = orderIds.slice(i, i + 500);
      items += (await prisma.orderItem.deleteMany({ where: { order_id: { in: chunk } } })).count;
      payments += (await prisma.payment.deleteMany({ where: { order_id: { in: chunk } } })).count;
    }
    payments += (
      await prisma.payment.deleteMany({
        where: { tenant_id: TENANT, order: { warehouse_id: w.id } }
      })
    ).count;
    await prisma.orderStatusLog.deleteMany({
      where: { order: { tenant_id: TENANT, warehouse_id: w.id } }
    });
    await prisma.salesReturn.deleteMany({
      where: { tenant_id: TENANT, warehouse_id: w.id }
    });
    orders += (await prisma.order.deleteMany({ where: { tenant_id: TENANT, warehouse_id: w.id } })).count;
    await prisma.client.updateMany({
      where: { tenant_id: TENANT, warehouse_id: w.id },
      data: { warehouse_id: null }
    });
    await prisma.user.updateMany({
      where: { tenant_id: TENANT, warehouse_id: w.id },
      data: { warehouse_id: null }
    });
    await prisma.workSlot.updateMany({
      where: { tenant_id: TENANT, warehouse_id: w.id },
      data: { warehouse_id: null }
    });
    await prisma.warehouse.delete({ where: { id: w.id } });
  }
  console.log(JSON.stringify({ deletedWarehouses: targets.length, orders, items, payments }));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
