/**
 * Filial omboridagi buyurtma/to‘lov/status log/qaytarishni o‘chiradi (mijoz qoladi).
 * npx tsx scripts/wipe-branch-docs.ts <warehouseCode...>
 */
import { prisma } from "../src/config/database";

const TENANT = 1;
const codes = process.argv.slice(2);
if (!codes.length) throw new Error("warehouse code kerak, masalan 001 f2-WH f5-WH");

async function wipeWh(code: string) {
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code },
    select: { id: true, name: true, code: true }
  });
  if (!wh) {
    console.log(JSON.stringify({ code, missing: true }));
    return;
  }
  const desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: `${wh.name} Kassa` },
    select: { id: true }
  });
  const orderIds = (
    await prisma.order.findMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id },
      select: { id: true }
    })
  ).map((o) => o.id);

  let items = 0;
  let payments = 0;
  let logs = 0;
  let returns = 0;
  for (let i = 0; i < orderIds.length; i += 500) {
    const chunk = orderIds.slice(i, i + 500);
    items += (await prisma.orderItem.deleteMany({ where: { order_id: { in: chunk } } })).count;
    payments += (await prisma.payment.deleteMany({ where: { order_id: { in: chunk } } })).count;
    logs += (await prisma.orderStatusLog.deleteMany({ where: { order_id: { in: chunk } } })).count;
  }
  if (desk) {
    payments += (
      await prisma.payment.deleteMany({
        where: { tenant_id: TENANT, cash_desk_id: desk.id }
      })
    ).count;
  }
  returns = (
    await prisma.salesReturn.deleteMany({
      where: { tenant_id: TENANT, warehouse_id: wh.id }
    })
  ).count;
  const orders = (await prisma.order.deleteMany({ where: { tenant_id: TENANT, warehouse_id: wh.id } })).count;
  console.log(JSON.stringify({ code: wh.code, name: wh.name, orders, items, payments, logs, returns }));
}

async function main() {
  for (const code of codes) await wipeWh(code);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
