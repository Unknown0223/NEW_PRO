/**
 * Region/city «Namangan», lekin ombor Andijon (001) bo‘lgan faol kartochkalarni f2-WH ga o‘tkazadi.
 * Sukut: dry-run. Yozish: --apply. Prod: --allow-prod + NAMANGAN_PROD_APPLY=1
 *
 * npx tsx scripts/repair-namangan-oblast-wh-mismatch.ts [--apply] [--allow-prod]
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";

const TENANT = 1;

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

  const andWh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  const namWh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f2-WH" },
    select: { id: true }
  });
  const namCash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Namangan", mode: "insensitive" } },
    select: { id: true }
  });
  if (!andWh || !namWh || !namCash) throw new Error("ombor/kassa yo‘q");

  const rows = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: andWh.id,
      merged_into_client_id: null,
      is_active: true,
      OR: [
        { region: { contains: "namangan", mode: "insensitive" } },
        { city: { contains: "namangan", mode: "insensitive" } }
      ]
    },
    select: {
      id: true,
      client_code: true,
      name: true,
      cash_desk_id: true,
      client_balances: { take: 1, select: { balance: true } }
    },
    orderBy: { id: "asc" }
  });

  // Namangan da bir xil faol kod bo‘lsa — o‘tkazmaymiz (unique).
  const codes = rows.map((r) => r.client_code).filter(Boolean) as string[];
  const collisions = codes.length
    ? await prisma.client.findMany({
        where: {
          tenant_id: TENANT,
          warehouse_id: namWh.id,
          merged_into_client_id: null,
          is_active: true,
          client_code: { in: codes }
        },
        select: { client_code: true, id: true }
      })
    : [];
  const collide = new Set(collisions.map((c) => c.client_code));
  const movable = rows.filter((r) => !r.client_code || !collide.has(r.client_code));
  const skipped = rows.filter((r) => r.client_code && collide.has(r.client_code));

  let clientsUpdated = 0;
  let ordersUpdated = 0;
  let ordersSkippedConflict = 0;
  if (!dry && movable.length) {
    const ids = movable.map((r) => r.id);
    clientsUpdated = (
      await prisma.client.updateMany({
        where: { id: { in: ids }, tenant_id: TENANT },
        data: { warehouse_id: namWh.id, cash_desk_id: namCash.id }
      })
    ).count;
    // (tenant, warehouse, number) unique — to‘qnashadiganlarni o‘tkazmaymiz.
    const moved = await prisma.$queryRaw<{ id: number }[]>`
      WITH candidates AS (
        SELECT o.id, o.number
        FROM orders o
        WHERE o.tenant_id = ${TENANT}
          AND o.warehouse_id = ${andWh.id}
          AND o.client_id IN (${Prisma.join(ids)})
      ),
      safe AS (
        SELECT c.id
        FROM candidates c
        WHERE NOT EXISTS (
          SELECT 1 FROM orders x
          WHERE x.tenant_id = ${TENANT}
            AND x.warehouse_id = ${namWh.id}
            AND x.number = c.number
        )
        AND c.number NOT IN (
          SELECT number FROM candidates GROUP BY number HAVING count(*) > 1
        )
      )
      UPDATE orders o
      SET warehouse_id = ${namWh.id}
      FROM safe s
      WHERE o.id = s.id
      RETURNING o.id
    `;
    ordersUpdated = moved.length;
    const remaining = await prisma.order.count({
      where: { tenant_id: TENANT, client_id: { in: ids }, warehouse_id: andWh.id }
    });
    ordersSkippedConflict = remaining;
  }

  const after = dry
    ? null
    : await prisma.$queryRaw<{ filial: string; oblast: string }[]>`
        SELECT
          (
            SELECT coalesce(sum(cb.balance),0)::text FROM clients c
            JOIN client_balances cb ON cb.client_id=c.id
            WHERE c.tenant_id=${TENANT} AND c.warehouse_id=${namWh.id}
              AND c.merged_into_client_id IS NULL AND c.is_active
          ) AS filial,
          (
            SELECT coalesce(sum(cb.balance),0)::text FROM clients c
            JOIN client_balances cb ON cb.client_id=c.id
            WHERE c.tenant_id=${TENANT} AND c.merged_into_client_id IS NULL AND c.is_active
              AND (c.region ILIKE '%namangan%' OR c.city ILIKE '%namangan%')
          ) AS oblast
      `;

  console.log(
    JSON.stringify(
      {
        host,
        dry,
        found: rows.length,
        movable: movable.map((r) => ({
          id: r.id,
          code: r.client_code,
          name: r.name,
          bal: r.client_balances[0]?.balance?.toString() ?? "0"
        })),
        skipped: skipped.map((r) => ({ id: r.id, code: r.client_code })),
        clientsUpdated: dry ? 0 : clientsUpdated,
        ordersUpdated: dry ? 0 : ordersUpdated,
        ordersSkippedConflict: dry ? 0 : ordersSkippedConflict,
        after: after?.[0] ?? null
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
