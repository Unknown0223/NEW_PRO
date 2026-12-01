/**
 * Importdan keyin DB vs pull solishtiruvi.
 * npx tsx scripts/verify-salesdoc-marked-db.ts
 */
import { PrismaClient } from "@prisma/client";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { salesDocMarkedOrderPrefix, sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const TENANT = 1;
const prisma = new PrismaClient();

const PULL = process.env.SALESDOC_PULL_ROOT?.trim() || "E:/salesdoc-pull";
const ALL_BRANCHES = [
  { root: `${PULL}/andijon`, branch: "Andijon", dealerId: "1", whCode: "001" },
  { root: `${PULL}/namangan`, branch: "Namangan", dealerId: "2", whCode: "f2-WH" },
  { root: `${PULL}/qoqon`, branch: "Qoqon", dealerId: "5", whCode: "f5-WH" }
] as const;
const only = (process.env.SALESDOC_ONLY ?? "").trim().toLowerCase();
const BRANCHES = only
  ? ALL_BRANCHES.filter(
      (b) =>
        b.branch.toLowerCase() === only ||
        b.root.toLowerCase().endsWith(`/${only}`) ||
        b.root.toLowerCase().endsWith(`\\${only}`)
    )
  : ALL_BRANCHES;

async function verifyOne(b: (typeof BRANCHES)[number]) {
  const prefix = salesDocMarkedOrderPrefix(b.dealerId);
  if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
  else delete process.env.SALESDOC_ORDER_PREFIX;

  const data = loadSalesDoc(b.root, b.branch);
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: b.whCode },
    select: { id: true, name: true, code: true }
  });
  if (!wh) return { branch: b.branch, missingWarehouse: true };

  const ordersAgg = new Map<string, { clientId: string; sum: number }>();
  for (const line of data.lines) {
    if (!line.orderId || !line.date) continue;
    const o = ordersAgg.get(line.orderId) ?? { clientId: line.clientId, sum: 0 };
    o.sum += line.sum;
    ordersAgg.set(line.orderId, o);
  }
  const clientIds = new Set(data.clients.map((c) => c.id));
  const expectedNumbers = new Set<string>();
  for (const [id, o] of ordersAgg) {
    if (o.sum === 0 || !clientIds.has(o.clientId)) continue;
    expectedNumbers.add(sdOrderNumber(id));
  }

  const dbOrders = await prisma.order.count({ where: { tenant_id: TENANT, warehouse_id: wh.id } });
  const dbClients = await prisma.client.count({ where: { tenant_id: TENANT, warehouse_id: wh.id } });
  const desk = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: `${b.branch} Kassa` },
    select: { id: true }
  });
  const dbPayments = desk
    ? await prisma.payment.count({ where: { tenant_id: TENANT, cash_desk_id: desk.id } })
    : 0;
  const dbUsers = await prisma.user.count({
    where: { tenant_id: TENANT, branch: { contains: b.branch, mode: "insensitive" } }
  });
  const dbReturns = await prisma.salesReturn.count({
    where: { tenant_id: TENANT, warehouse_id: wh.id }
  });
  const dbBonuses = await prisma.bonusRule.count({
    where: { tenant_id: TENANT, scope_branch_codes: { has: b.branch } }
  });
  const dbDelivery = await prisma.orderStatusLog.count({
    where: {
      superseded_at: null,
      to_status: { in: ["delivering", "delivered"] },
      order: { tenant_id: TENANT, warehouse_id: wh.id }
    }
  });

  // sample expected numbers present?
  const sample = [...expectedNumbers].slice(0, 50);
  const foundSample = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, number: { in: sample } },
    select: { number: true }
  });
  const cashExpected = data.cash.filter((c) => c.sum > 0 && clientIds.has(c.clientId)).length;
  const returnRows = data.returns.filter((r) => r.dealerId === b.dealerId);
  const returnDocsExpected = new Set(returnRows.map((r) => r.orderId).filter(Boolean)).size;
  const bonusesExpected = data.bonuses.filter((x) => x.dealerIds.includes(b.dealerId) && x.name).length;
  const uniqueClientCodes = new Set(data.clients.map((c) => c.id.slice(0, 32)).filter(Boolean)).size;

  const orderGap = expectedNumbers.size - dbOrders;
  const clientGap = uniqueClientCodes - dbClients;
  // ≤10 kod boshqa omborda (Andijon birinchi import) qolishi mumkin
  const clientsOnWhOk = dbClients + 10 >= uniqueClientCodes;
  const ok = orderGap === 0 && dbPayments === cashExpected && clientsOnWhOk;

  return {
    branch: b.branch,
    warehouse: wh,
    ok,
    clients: { pullRows: data.clients.length, uniqueCodes: uniqueClientCodes, db: dbClients, gap: clientGap },
    orders: { expectedInsertable: expectedNumbers.size, db: dbOrders, gap: orderGap },
    payments: { pullPositiveWithClient: cashExpected, db: dbPayments, gap: cashExpected - dbPayments },
    returns: {
      pullRows: returnRows.length,
      pullDistinctOrders: returnDocsExpected,
      dbDocs: dbReturns,
      note: "DB hujjat = buyurtma bo‘yicha guruh"
    },
    bonuses: { pullNamedDealer: bonusesExpected, dbScopedOrCreated: dbBonuses },
    deliveryLogs: dbDelivery,
    staffUsers: dbUsers,
    sampleOrdersChecked: sample.length,
    sampleOrdersFound: foundSample.length,
    samplePrefixOk: foundSample.every((r) =>
      prefix ? r.number.startsWith(prefix) : !/^f\d+-/.test(r.number)
    )
  };
}

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { id: TENANT }, select: { slug: true } });
  const branches = [];
  for (const b of BRANCHES) branches.push(await verifyOne(b));
  const allOk = branches.every((r) => "ok" in r && r.ok === true);
  console.log(JSON.stringify({ tenant, allOk, branches }, null, 2));
  if (!allOk) process.exitCode = 2;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
