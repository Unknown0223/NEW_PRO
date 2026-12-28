/**
 * GPS monitoring demo qoldiqlarini o‘chirish ([gps-mon] mijozlar, GPS-MON zakazlar, …).
 * npx tsx scripts/cleanup-gps-monitoring-demo.ts [--dry]
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DRY = process.argv.includes("--dry");
const TENANT = Number(process.env.SEED_TENANT_ID || 1);

async function main() {
  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { name: { contains: "[gps-mon]", mode: "insensitive" } },
        { address: { contains: "GPS monitoring demo", mode: "insensitive" } }
      ]
    },
    select: { id: true, name: true }
  });
  const clientIds = clients.map((c) => c.id);

  const orders = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { number: { startsWith: "GPS-MON" } },
        ...(clientIds.length ? [{ client_id: { in: clientIds } }] : [])
      ]
    },
    select: { id: true, number: true }
  });

  const refusals = await prisma.clientRefusal.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { comment: { contains: "gps-monitoring", mode: "insensitive" } },
        ...(clientIds.length ? [{ client_id: { in: clientIds } }] : [])
      ]
    },
    select: { id: true }
  });

  const visits = await prisma.agentVisit.findMany({
    where: {
      tenant_id: TENANT,
      OR: [
        { notes: "gps-monitoring-demo" },
        ...(clientIds.length ? [{ client_id: { in: clientIds } }] : [])
      ]
    },
    select: { id: true }
  });

  const routes = await prisma.agentRouteDay.findMany({
    where: {
      tenant_id: TENANT,
      notes: { contains: "GPS monitoring demo", mode: "insensitive" }
    },
    select: { id: true, agent_id: true, route_date: true }
  });

  const summary = {
    dry: DRY,
    clients: clients.length,
    orders: orders.length,
    refusals: refusals.length,
    visits: visits.length,
    routes: routes.length,
    clientSample: clients.slice(0, 5),
    orderSample: orders.slice(0, 5)
  };

  if (DRY) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  await prisma.$transaction(async (tx) => {
    if (orders.length) {
      await tx.order.deleteMany({
        where: { tenant_id: TENANT, id: { in: orders.map((o) => o.id) } }
      });
    }
    if (refusals.length) {
      await tx.clientRefusal.deleteMany({
        where: { tenant_id: TENANT, id: { in: refusals.map((r) => r.id) } }
      });
    }
    if (visits.length) {
      await tx.agentVisit.deleteMany({
        where: { tenant_id: TENANT, id: { in: visits.map((v) => v.id) } }
      });
    }
    for (const r of routes) {
      await tx.agentLocationPing.deleteMany({
        where: {
          tenant_id: TENANT,
          agent_id: r.agent_id,
          recorded_at: {
            gte: r.route_date,
            lt: new Date(r.route_date.getTime() + 24 * 60 * 60 * 1000)
          }
        }
      });
    }
    if (routes.length) {
      await tx.agentRouteDay.deleteMany({
        where: { tenant_id: TENANT, id: { in: routes.map((r) => r.id) } }
      });
    }
    if (clientIds.length) {
      await tx.clientAgentAssignment.deleteMany({
        where: { tenant_id: TENANT, client_id: { in: clientIds } }
      });
      await tx.client.deleteMany({
        where: { tenant_id: TENANT, id: { in: clientIds } }
      });
    }
  });

  console.log(JSON.stringify({ ...summary, deleted: true }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
