/**
 * Prod/lokal: Namangan (f2-WH) da merge qilingan kartochkalarda qolgan
 * zakaz/to‘lov/balansni survivor ga ko‘chiradi, keyin card_net qayta hisoblaydi.
 *
 * npx tsx scripts/repair-namangan-merged-ledger-reattach.ts [--apply] [--allow-prod]
 * Sukut: dry-run. Yozish: --apply. Prod: --allow-prod + NAMANGAN_PROD_APPLY=1
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";
import {
  consolidateClientBalancesForMerge,
  reassignAgentAssignmentsForMerge
} from "../src/modules/clients/clients.merge.internals";

const TENANT = 1;
const WH_CODE = "f2-WH";

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (local) return { host, local };
  if (!allowProd) throw new Error(`faqat lokal DB yoki --allow-prod: ${host}`);
  if (process.env.NAMANGAN_PROD_APPLY !== "1") {
    throw new Error("prod uchun NAMANGAN_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

async function main() {
  const args = process.argv.slice(2);
  const dry = !args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  const { host } = assertDbTarget(allowProd);

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: WH_CODE },
    select: { id: true, name: true }
  });
  if (!wh) throw new Error(`${WH_CODE} yo‘q`);

  const dead = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      merged_into_client_id: { not: null }
    },
    select: { id: true, client_code: true, merged_into_client_id: true }
  });

  const bySurvivor = new Map<number, number[]>();
  for (const c of dead) {
    const sid = c.merged_into_client_id!;
    const list = bySurvivor.get(sid) ?? [];
    list.push(c.id);
    bySurvivor.set(sid, list);
  }

  let orders = 0;
  let payments = 0;
  let returns = 0;
  let opening = 0;
  let equipment = 0;
  let photos = 0;
  let visits = 0;
  let agentAssign = 0;

  if (!dry) {
    for (const [keepId, mergeIds] of bySurvivor) {
      await prisma.$transaction(async (tx) => {
        await consolidateClientBalancesForMerge(tx, TENANT, keepId, mergeIds);
        payments += (
          await tx.payment.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
        returns += (
          await tx.salesReturn.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
        equipment += (
          await tx.clientEquipment.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
        photos += (
          await tx.clientPhotoReport.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
        visits += (
          await tx.agentVisit.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
        opening += (
          await tx.clientOpeningBalanceEntry.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
        const ag = await reassignAgentAssignmentsForMerge(tx, TENANT, keepId, mergeIds);
        agentAssign += ag.agent_assignments_reassigned;
        orders += (
          await tx.order.updateMany({
            where: { tenant_id: TENANT, client_id: { in: mergeIds } },
            data: { client_id: keepId }
          })
        ).count;
      });
    }

    const survivors = [...bySurvivor.keys()];
    const activeIds = (
      await prisma.client.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
        select: { id: true }
      })
    ).map((c) => c.id);
    const balIds = [...new Set([...survivors, ...activeIds, ...dead.map((d) => d.id)])];
    const chunk = 800;
    for (let i = 0; i < balIds.length; i += chunk) {
      const part = balIds.slice(i, i + chunk);
      const nets = await loadLedgerCardNetByClient(TENANT, part);
      for (const id of part) {
        const bal = nets.get(id) ?? new Prisma.Decimal(0);
        await prisma.clientBalance.upsert({
          where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
          create: { tenant_id: TENANT, client_id: id, balance: bal },
          update: { balance: bal }
        });
      }
    }
  }

  const after = await prisma.$queryRaw<{ n: number; bal: string }[]>`
    SELECT count(*)::int AS n, coalesce(sum(cb.balance), 0)::text AS bal
    FROM clients c
    LEFT JOIN client_balances cb ON cb.client_id = c.id AND cb.tenant_id = ${TENANT}
    WHERE c.tenant_id = ${TENANT}
      AND c.warehouse_id = ${wh.id}
      AND c.merged_into_client_id IS NULL
  `;

  const ledgerCheck = await prisma.$queryRaw<{ net: string }[]>`
    SELECT (
      coalesce((
        SELECT sum(p.amount) FROM client_payments p
        JOIN clients c ON c.id = p.client_id
        WHERE p.tenant_id = ${TENANT} AND p.deleted_at IS NULL
          AND p.entry_kind = 'payment' AND c.warehouse_id = ${wh.id}
      ), 0)
      -
      coalesce((
        SELECT sum(o.total_sum) FROM orders o
        WHERE o.tenant_id = ${TENANT} AND o.warehouse_id = ${wh.id}
          AND o.order_type = 'order' AND o.status = 'delivered'
      ), 0)
    )::text AS net
  `;

  console.log(
    JSON.stringify(
      {
        host,
        dry,
        wh,
        deadPairs: dead.length,
        survivorGroups: bySurvivor.size,
        moved: dry
          ? null
          : { orders, payments, returns, opening, equipment, photos, visits, agentAssign },
        activeStoredAfter: after[0] ?? null,
        warehousePayMinusOrd: ledgerCheck[0]?.net ?? null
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
