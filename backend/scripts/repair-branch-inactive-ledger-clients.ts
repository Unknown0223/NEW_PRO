/**
 * Andijon (001) / Namangan (f2-WH): is_active=false lekin merged_into NULL va
 * zakaz/to‘lov/balans bor kartochkalarni qayta yoqadi + card_net qayta hisoblaydi.
 *
 * Sukut: dry-run. Yozish: --apply. Prod: --allow-prod + NAMANGAN_PROD_APPLY=1
 * npx tsx scripts/repair-branch-inactive-ledger-clients.ts [--apply] [--allow-prod]
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";

const TENANT = 1;
const WH_CODES = ["001", "f2-WH"] as const;

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (local) return host;
  if (!allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (process.env.NAMANGAN_PROD_APPLY !== "1") throw new Error("NAMANGAN_PROD_APPLY=1 kerak");
  return host;
}

async function main() {
  const dry = !process.argv.includes("--apply");
  const allowProd = process.argv.includes("--allow-prod");
  const host = assertDbTarget(allowProd);

  const whs = await prisma.warehouse.findMany({
    where: { tenant_id: TENANT, code: { in: [...WH_CODES] } },
    select: { id: true, code: true, name: true }
  });
  const whIds = whs.map((w) => w.id);

  const orphans = await prisma.$queryRaw<
    {
      id: number;
      client_code: string | null;
      name: string;
      warehouse_id: number;
      ords: number;
      pays: string;
      bal: string;
    }[]
  >`
    SELECT c.id, c.client_code, c.name, c.warehouse_id,
      (SELECT count(*)::int FROM orders o WHERE o.client_id = c.id) AS ords,
      coalesce((
        SELECT sum(p.amount)::text FROM client_payments p
        WHERE p.client_id = c.id AND p.deleted_at IS NULL
      ), '0') AS pays,
      coalesce((SELECT cb.balance::text FROM client_balances cb WHERE cb.client_id = c.id), '0') AS bal
    FROM clients c
    WHERE c.tenant_id = ${TENANT}
      AND c.warehouse_id IN (${Prisma.join(whIds)})
      AND c.merged_into_client_id IS NULL
      AND c.is_active = false
      AND (
        EXISTS (SELECT 1 FROM orders o WHERE o.client_id = c.id)
        OR EXISTS (
          SELECT 1 FROM client_payments p
          WHERE p.client_id = c.id AND p.deleted_at IS NULL
        )
        OR EXISTS (
          SELECT 1 FROM client_balances cb
          WHERE cb.client_id = c.id AND cb.balance <> 0
        )
      )
    ORDER BY c.warehouse_id, c.id
  `;

  const blocked: typeof orphans = [];
  const activatable: typeof orphans = [];
  for (const row of orphans) {
    const code = (row.client_code ?? "").trim();
    if (!code) {
      activatable.push(row);
      continue;
    }
    const other = await prisma.client.findFirst({
      where: {
        tenant_id: TENANT,
        is_active: true,
        merged_into_client_id: null,
        client_code: code,
        NOT: { id: row.id }
      },
      select: { id: true, warehouse_id: true }
    });
    if (other) blocked.push(row);
    else activatable.push(row);
  }

  let activated = 0;
  if (!dry && activatable.length) {
    const ids = activatable.map((r) => r.id);
    activated = (
      await prisma.client.updateMany({
        where: { id: { in: ids }, tenant_id: TENANT },
        data: { is_active: true }
      })
    ).count;
    const nets = await loadLedgerCardNetByClient(TENANT, ids);
    for (const id of ids) {
      const bal = nets.get(id) ?? new Prisma.Decimal(0);
      await prisma.clientBalance.upsert({
        where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
        create: { tenant_id: TENANT, client_id: id, balance: bal },
        update: { balance: bal }
      });
    }
  }

  const audit = await prisma.$queryRaw<
    { code: string; active: number; merged: number; inactive_unmerged: number }[]
  >`
    SELECT w.code,
      count(*) FILTER (WHERE c.merged_into_client_id IS NULL AND c.is_active)::int AS active,
      count(*) FILTER (WHERE c.merged_into_client_id IS NOT NULL)::int AS merged,
      count(*) FILTER (WHERE c.merged_into_client_id IS NULL AND NOT c.is_active)::int AS inactive_unmerged
    FROM clients c
    JOIN warehouses w ON w.id = c.warehouse_id
    WHERE c.tenant_id = ${TENANT} AND w.code IN ('001', 'f2-WH')
    GROUP BY w.code
    ORDER BY w.code
  `;

  console.log(
    JSON.stringify(
      {
        host,
        dry,
        whs,
        orphans: orphans.length,
        activatable: activatable.map((r) => ({
          id: r.id,
          code: r.client_code,
          wh: r.warehouse_id,
          ords: r.ords,
          pays: r.pays,
          bal: r.bal
        })),
        blockedByActiveCode: blocked.map((r) => ({
          id: r.id,
          code: r.client_code,
          wh: r.warehouse_id
        })),
        activated: dry ? 0 : activated,
        audit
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
