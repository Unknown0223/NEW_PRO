/**
 * Andijon/Namangan/Qoqon: uy ombor/viloyat + PMNAM007→PMQQ005 remap.
 * npx tsx scripts/repair-marked-branch-home-mixup.ts [--dry]
 */
import { PrismaClient } from "@prisma/client";
import {
  applyPlannedHomesToClientWh,
  planMarkedClientHomeRepairs,
  planOrdersAlignToClientWarehouse,
  planVacantAgentRemaps
} from "./lib/marked-branch-home-mixup.pure";

const prisma = new PrismaClient();
const TENANT = 1;
const DRY = process.argv.includes("--dry");
const BRANCH_WH = [2, 3, 4] as const;

async function main() {
  const homes = [
    { warehouseId: 2, region: "ANDIJON VILOYATI", agentPrefixes: ["PMAND", "ANDEX", "ANDSV"] },
    { warehouseId: 3, region: "NAMANGAN VILOYATI", agentPrefixes: ["PMNAM", "NAMEX", "NAMSV"] },
    { warehouseId: 4, region: "QOQON SHAXAR", agentPrefixes: ["PMQQ", "QQEX"] }
  ];
  const agentPrefixes = [...new Set(homes.flatMap((h) => h.agentPrefixes))];

  const pmqq005 = await prisma.user.findFirst({
    where: { tenant_id: TENANT, code: "PMQQ005" },
    select: { id: true }
  });
  if (!pmqq005) throw new Error("PMQQ005 topilmadi");
  const pmnam007 = await prisma.user.findFirst({
    where: { tenant_id: TENANT, code: "PMNAM007" },
    select: { id: true }
  });
  if (!pmnam007) throw new Error("PMNAM007 topilmadi");

  const agents = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      OR: agentPrefixes.map((p) => ({ code: { startsWith: p } }))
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
    select: { id: true, warehouse_id: true, region: true, agent_id: true }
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
  const remapIds = new Set(remaps.map((r) => r.id));

  const afterRemap = rows.map((r) =>
    remapIds.has(r.id) ? { ...r, agentCode: "PMQQ005" } : r
  );
  const homesFix = planMarkedClientHomeRepairs(afterRemap, homes);
  const homeById = new Map(homesFix.map((h) => [h.id, h]));

  const orders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: { in: [...BRANCH_WH] } },
    select: { id: true, warehouse_id: true, client_id: true }
  });
  const orderClientIds = [
    ...new Set(orders.map((o) => o.client_id).filter((id): id is number => id != null))
  ];
  const clientWh = new Map(
    (
      await prisma.client.findMany({
        where: { tenant_id: TENANT, id: { in: orderClientIds } },
        select: { id: true, warehouse_id: true }
      })
    ).map((c) => [c.id, c.warehouse_id])
  );
  // Buyurtma rejasini home tuzatishidan KEYINGI ombor bilan hisobla
  const clientWhAfterHomes = applyPlannedHomesToClientWh(clientWh, homesFix);
  const orderFix = planOrdersAlignToClientWarehouse(
    orders.map((o) => ({
      orderId: o.id,
      orderWh: o.warehouse_id,
      clientWh: o.client_id != null ? clientWhAfterHomes.get(o.client_id) ?? null : null
    })),
    [...BRANCH_WH]
  );
  const orderById = new Map(orders.map((o) => [o.id, o]));

  if (!DRY) {
    await prisma.$transaction(async (tx) => {
      for (const r of remaps) {
        const updated = await tx.client.updateMany({
          where: {
            id: r.id,
            tenant_id: TENANT,
            agent_id: pmnam007.id
          },
          data: { agent_id: r.toAgentId }
        });
        if (updated.count === 0) {
          const cur = await tx.client.findFirst({
            where: { id: r.id, tenant_id: TENANT },
            select: { agent_id: true }
          });
          if (cur?.agent_id !== r.toAgentId) {
            throw new Error(`remap conflict client=${r.id}`);
          }
        }
      }
      for (const h of homesFix) {
        const prev = rows.find((x) => x.id === h.id);
        const updated = await tx.client.updateMany({
          where: {
            id: h.id,
            tenant_id: TENANT,
            warehouse_id: prev?.warehouseId ?? null,
            region: prev?.region ?? null
          },
          data: { warehouse_id: h.warehouseId, region: h.region }
        });
        if (updated.count === 0) {
          const cur = await tx.client.findFirst({
            where: { id: h.id, tenant_id: TENANT },
            select: { warehouse_id: true, region: true }
          });
          if (cur?.warehouse_id !== h.warehouseId || cur?.region !== h.region) {
            throw new Error(`home conflict client=${h.id}`);
          }
        }
      }
      for (const o of orderFix) {
        const prev = orderById.get(o.orderId);
        if (!prev) throw new Error(`order missing ${o.orderId}`);
        const updated = await tx.order.updateMany({
          where: {
            id: o.orderId,
            tenant_id: TENANT,
            warehouse_id: prev.warehouse_id
          },
          data: { warehouse_id: o.toWarehouseId }
        });
        if (updated.count === 0) {
          const cur = await tx.order.findFirst({
            where: { id: o.orderId, tenant_id: TENANT },
            select: { warehouse_id: true }
          });
          if (cur?.warehouse_id !== o.toWarehouseId) {
            throw new Error(`order conflict order=${o.orderId}`);
          }
        }
      }
    });
  }

  console.log(
    JSON.stringify(
      {
        dry: DRY,
        remaps: remaps.length,
        homesFix: homesFix.length,
        orderFix: orderFix.length,
        agentPrefixes,
        remapSample: remaps.slice(0, 5),
        homeSample: homesFix.slice(0, 10),
        orderSample: orderFix.slice(0, 10),
        homePreview: [...homeById.values()].slice(0, 3)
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
