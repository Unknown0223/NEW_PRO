/**
 * Andijon mijozlari client_balances ni card_net dan to‘ldiradi.
 * npx tsx scripts/sync-andijon-card-net-balances.ts
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";

const TENANT = 1;

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function main() {
  assertLocal();
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  if (!wh) throw new Error("Andijon ombori yo‘q");

  const fromWh = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true }
  });
  const fromOrders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    distinct: ["client_id"],
    select: { client_id: true }
  });
  const ids = [...new Set([...fromWh.map((c) => c.id), ...fromOrders.map((o) => o.client_id)])];
  const nets = await loadLedgerCardNetByClient(TENANT, ids);

  let upserted = 0;
  for (const id of ids) {
    const bal = nets.get(id) ?? new Prisma.Decimal(0);
    await prisma.clientBalance.upsert({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
      create: { tenant_id: TENANT, client_id: id, balance: bal },
      update: { balance: bal }
    });
    upserted += 1;
  }

  const sample = await prisma.client.findFirst({
    where: { tenant_id: TENANT, client_code: "a7_2344" },
    select: {
      id: true,
      client_balances: { select: { balance: true }, take: 1 }
    }
  });

  console.log(
    JSON.stringify(
      {
        clients: ids.length,
        upserted,
        sample_a7_2344: sample?.client_balances[0]?.balance?.toString() ?? null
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
