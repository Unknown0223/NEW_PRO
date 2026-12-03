/**
 * Fargona: PMFAR mijozlarini uy ombor/viloyatga qaytarish;
 * Fargona omboriga yozilgan boshqa filial zakazlarini client.warehouse ga ko‘chirish.
 *
 * npx tsx scripts/repair-fargona-base-mixup.ts
 * npx tsx scripts/repair-fargona-base-mixup.ts --dry
 */
import { PrismaClient } from "@prisma/client";
import {
  planFargonaClientHomeRepairs,
  planOrdersMisfiledOnFargonaWarehouse
} from "./lib/fargona-base-mixup.pure";

const prisma = new PrismaClient();
const TENANT = 1;
const DRY = process.argv.includes("--dry");
const FARGONA_REGION = "FARGONA VILOYATI";

async function main() {
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, OR: [{ name: { equals: "Fargona", mode: "insensitive" } }, { id: 1 }] },
    select: { id: true, name: true }
  });
  if (!wh) throw new Error("Fargona ombori topilmadi");

  const agents = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [{ code: { startsWith: "PMFAR" } }, { code: { startsWith: "FEREX" } }]
    },
    select: { id: true, code: true }
  });
  const agentCode = new Map(agents.map((a) => [a.id, a.code]));

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      merged_into_client_id: null,
      agent_id: { in: agents.map((a) => a.id) }
    },
    select: { id: true, warehouse_id: true, region: true, agent_id: true, client_code: true, name: true }
  });

  const clientPlan = planFargonaClientHomeRepairs(
    clients.map((c) => ({
      id: c.id,
      warehouseId: c.warehouse_id,
      region: c.region,
      agentCode: c.agent_id ? agentCode.get(c.agent_id) ?? null : null
    })),
    { fargonaWarehouseId: wh.id, fargonaRegion: FARGONA_REGION }
  );

  const misfiledOrders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, warehouse_id: true, client_id: true, number: true }
  });
  const clientWh = new Map(
    (
      await prisma.client.findMany({
        where: {
          tenant_id: TENANT,
          id: { in: [...new Set(misfiledOrders.map((o) => o.client_id).filter(Boolean) as number[])] }
        },
        select: { id: true, warehouse_id: true }
      })
    ).map((c) => [c.id, c.warehouse_id])
  );
  const orderPlan = planOrdersMisfiledOnFargonaWarehouse(
    misfiledOrders.map((o) => ({
      orderId: o.id,
      orderWh: o.warehouse_id,
      clientWh: o.client_id ? clientWh.get(o.client_id) ?? null : null
    })),
    wh.id
  );

  if (!DRY) {
    for (const p of clientPlan) {
      await prisma.client.update({
        where: { id: p.id },
        data: { warehouse_id: p.warehouseId, region: p.region }
      });
    }
    for (const p of orderPlan) {
      await prisma.order.update({
        where: { id: p.orderId },
        data: { warehouse_id: p.toWarehouseId }
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        dry: DRY,
        fargonaWh: wh,
        clientsFixed: clientPlan.length,
        clientSamples: clientPlan.slice(0, 20).map((p) => {
          const c = clients.find((x) => x.id === p.id)!;
          return {
            id: p.id,
            code: c.client_code,
            name: c.name,
            fromWh: c.warehouse_id,
            fromRegion: c.region,
            toWh: p.warehouseId,
            toRegion: p.region
          };
        }),
        ordersFixed: orderPlan.length,
        orderSamples: orderPlan.slice(0, 20)
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
