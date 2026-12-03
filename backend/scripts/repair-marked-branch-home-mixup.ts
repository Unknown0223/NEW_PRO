/**
 * Andijon/Namangan/Qoqon: uy ombor/viloyat + PMNAM007→PMQQ005 remap.
 * npx tsx scripts/repair-marked-branch-home-mixup.ts [--dry]
 */
import { PrismaClient } from "@prisma/client";
import {
  planMarkedClientHomeRepairs,
  planOrdersAlignToClientWarehouse,
  planVacantAgentRemaps
} from "./lib/marked-branch-home-mixup.pure";

const prisma = new PrismaClient();
const TENANT = 1;
const DRY = process.argv.includes("--dry");

async function main() {
  const homes = [
    { warehouseId: 2, region: "ANDIJON VILOYATI", agentPrefixes: ["PMAND", "ANDEX", "ANDSV"] },
    { warehouseId: 3, region: "NAMANGAN VILOYATI", agentPrefixes: ["PMNAM", "NAMEX", "NAMSV"] },
    { warehouseId: 4, region: "QOQON SHAXAR", agentPrefixes: ["PMQQ", "QQEX"] }
  ];

  const pmqq005 = await prisma.user.findFirst({
    where: { tenant_id: TENANT, code: "PMQQ005" },
    select: { id: true }
  });
  if (!pmqq005) throw new Error("PMQQ005 topilmadi");

  const agents = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { code: { startsWith: "PMAND" } },
        { code: { startsWith: "PMNAM" } },
        { code: { startsWith: "PMQQ" } },
        { code: { startsWith: "ANDEX" } },
        { code: { startsWith: "NAMEX" } },
        { code: { startsWith: "QQEX" } }
      ]
    },
    select: { id: true, code: true }
  });
  const codeById = new Map(agents.map((a) => [a.id, a.code]));

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      merged_into_client_id: null,
      agent_id: { in: agents.map((a) => a.id) }
    },
    select: { id: true, warehouse_id: true, region: true, agent_id: true, client_code: true }
  });

  const rows = clients.map((c) => ({
    id: c.id,
    warehouseId: c.warehouse_id,
    region: c.region,
    agentCode: c.agent_id ? codeById.get(c.agent_id) ?? null : null
  }));

  const remaps = planVacantAgentRemaps(rows, {
    fromAgentCode: "PMNAM007",
    toAgentId: pmqq005.id,
    homeWarehouseId: 4,
    homeRegion: "QOQON SHAXAR"
  });

  // Remapdan keyin home repair — yangilangan agent kodlari bilan
  const afterRemap = rows.map((r) => {
    const hit = remaps.find((x) => x.id === r.id);
    return hit ? { ...r, agentCode: "PMQQ005" } : r;
  });
  const homesFix = planMarkedClientHomeRepairs(afterRemap, homes);

  const orders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: { in: [2, 3, 4] } },
    select: { id: true, warehouse_id: true, client_id: true }
  });
  const clientWh = new Map(
    (
      await prisma.client.findMany({
        where: {
          id: { in: [...new Set(orders.map((o) => o.client_id).filter(Boolean) as number[])] }
        },
        select: { id: true, warehouse_id: true }
      })
    ).map((c) => [c.id, c.warehouse_id])
  );
  const orderFix = planOrdersAlignToClientWarehouse(
    orders.map((o) => ({
      orderId: o.id,
      orderWh: o.warehouse_id,
      clientWh: o.client_id ? clientWh.get(o.client_id) ?? null : null
    })),
    [2, 3, 4]
  );

  if (!DRY) {
    for (const r of remaps) {
      await prisma.client.update({ where: { id: r.id }, data: { agent_id: r.toAgentId } });
    }
    for (const h of homesFix) {
      await prisma.client.update({
        where: { id: h.id },
        data: { warehouse_id: h.warehouseId, region: h.region }
      });
    }
    for (const o of orderFix) {
      await prisma.order.update({
        where: { id: o.orderId },
        data: { warehouse_id: o.toWarehouseId }
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        dry: DRY,
        remaps: remaps.length,
        homesFix: homesFix.length,
        orderFix: orderFix.length,
        remapSample: remaps.slice(0, 5),
        homeSample: homesFix.slice(0, 10),
        orderSample: orderFix.slice(0, 10)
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
