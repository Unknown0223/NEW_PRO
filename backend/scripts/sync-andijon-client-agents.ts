/**
 * Andijon SD clients.json dagi PMAND* kodlarni clients.agent_id ga yozadi.
 * npx tsx scripts/sync-andijon-client-agents.ts [snapshotRoot]
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { syncSalesDocClientAgents } from "./lib/salesdoc-client-agent-sync";

const TENANT = 1;

async function main() {
  const rootArg = process.argv[2]?.trim();
  const root =
    rootArg ||
    path.join("..", "tmp", "salesdoc-snapshot", "2026-12-07", "andijon");
  if (!fs.existsSync(path.join(root, "03-mijoz", "clients.json"))) {
    throw new Error(`clients.json topilmadi: ${root}`);
  }
  const data = loadSalesDoc(root, "Andijon");
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  if (!wh) throw new Error("warehouse 001 yo‘q");

  const sa = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      merged_into_client_id: null
    },
    select: { id: true, client_code: true }
  });
  const clientId = new Map<string, number>();
  for (const c of sa) {
    if (c.client_code && !clientId.has(c.client_code)) clientId.set(c.client_code, c.id);
  }

  const beforeNull = await prisma.client.count({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      merged_into_client_id: null,
      agent_id: null
    }
  });

  const result = await syncSalesDocClientAgents(prisma, data.clients, clientId, wh.id);

  const byAgent = await prisma.$queryRaw<
    Array<{ code: string | null; n: number }>
  >`
    SELECT u.code, count(*)::int AS n
    FROM clients c
    LEFT JOIN users u ON u.id = c.agent_id
    WHERE c.tenant_id = ${TENANT}
      AND c.warehouse_id = ${wh.id}
      AND c.merged_into_client_id IS NULL
    GROUP BY u.code
    ORDER BY u.code NULLS LAST
  `;

  const afterNull = await prisma.client.count({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      merged_into_client_id: null,
      agent_id: null
    }
  });

  const balPath = path.join(root, "06-pul", "client-balances.json");
  const balN = fs.existsSync(balPath)
    ? ((JSON.parse(fs.readFileSync(balPath, "utf8")) as { clients?: unknown[] }).clients
        ?.length ?? 0)
    : 0;
  const onlySa = sa.filter((c) => c.client_code && !data.clients.some((d) => d.id === c.client_code));

  console.log(
    JSON.stringify(
      {
        count_explain: {
          sd_spravochnik: data.clients.length,
          sd_balance_card: balN,
          sa_clients: sa.length,
          sa_only_stubs: onlySa.map((c) => c.client_code),
          note: "SD UI «баланс» ~1413; SA ro‘yxat = spravochnik + SD hujjatida bor, spravochnikda yo‘q kodlar"
        },
        before_null_agent: beforeNull,
        after_null_agent: afterNull,
        ...result,
        by_agent: byAgent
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
  .finally(async () => {
    await prisma.$disconnect();
  });
