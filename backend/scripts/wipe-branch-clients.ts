/**
 * Filial omboridagi mijozlar va balanslarini o‘chiradi (buyurtmalar oldin wipe qilingan bo‘lishi kerak).
 * npx tsx scripts/wipe-branch-clients.ts <warehouseCode...>
 */
import { prisma } from "../src/config/database";

const TENANT = 1;
const codes = process.argv.slice(2);
if (!codes.length) throw new Error("warehouse code kerak, masalan f5-WH");

async function wipeClients(code: string) {
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code },
    select: { id: true, name: true, code: true }
  });
  if (!wh) {
    console.log(JSON.stringify({ code, missing: true }));
    return;
  }
  const clients = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true }
  });
  const ids = clients.map((c) => c.id);
  let balances = 0;
  let movements = 0;
  let deleted = 0;
  for (let i = 0; i < ids.length; i += 400) {
    const chunk = ids.slice(i, i + 400);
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
      balances += (
        await prisma.clientBalance.deleteMany({
          where: { id: { in: balIds } }
        })
      ).count;
    }
    const payIds = (
      await prisma.payment.findMany({
        where: { tenant_id: TENANT, client_id: { in: chunk } },
        select: { id: true }
      })
    ).map((p) => p.id);
    if (payIds.length) {
      await prisma.paymentAllocation.deleteMany({
        where: { payment_id: { in: payIds } }
      });
      await prisma.payment.deleteMany({
        where: { id: { in: payIds } }
      });
    }
    await prisma.clientPhotoReport
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    await prisma.agentVisit
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    await prisma.clientAgentAssignment
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    await prisma.clientEquipment
      .deleteMany({ where: { tenant_id: TENANT, client_id: { in: chunk } } })
      .catch(() => undefined);
    deleted += (
      await prisma.client.deleteMany({
        where: { tenant_id: TENANT, id: { in: chunk } }
      })
    ).count;
  }
  console.log(
    JSON.stringify({
      code: wh.code,
      name: wh.name,
      clients: deleted,
      balances,
      movements
    })
  );
}

async function main() {
  for (const code of codes) await wipeClients(code);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
