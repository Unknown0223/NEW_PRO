/**
 * Namangan mijozlariga yopishgan Andijon (001) zakazlarini to‘g‘ri omborga qaytaradi.
 * npx tsx scripts/repair-namangan-cross-wh-orders.ts [--apply] [--allow-prod]
 * Sukut: dry-run. Yozish: --apply.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";
import {
  consolidateClientBalancesForMerge,
  reassignAgentAssignmentsForMerge
} from "../src/modules/clients/clients.merge.internals";

const TENANT = 1;

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (local) return;
  if (!allowProd) throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  if (process.env.NAMANGAN_PROD_APPLY !== "1") throw new Error("NAMANGAN_PROD_APPLY=1 kerak");
}

async function ensureAndijonClient(
  bareCode: string,
  name: string,
  andijonWhId: number,
  cashDeskId: number | null
): Promise<number> {
  const bare = bareCode.trim();
  const prefixed = bare.toLowerCase().startsWith("f1-") ? bare : `f1-${bare}`;
  // Avvalo Andijon ombordagi mavjud bare / f1- kartochka.
  const existing = await prisma.client.findFirst({
    where: {
      tenant_id: TENANT,
      warehouse_id: andijonWhId,
      merged_into_client_id: null,
      is_active: true,
      OR: [{ client_code: bare }, { client_code: prefixed }]
    },
    orderBy: { id: "asc" },
    select: { id: true }
  });
  if (existing) return existing.id;
  // Tenant-wide faol kod unique: Namangan bare band bo‘lsa f1- bilan yaratamiz.
  const created = await prisma.client.create({
    data: {
      tenant_id: TENANT,
      client_code: prefixed.slice(0, 32),
      name: name.slice(0, 200) || bare,
      warehouse_id: andijonWhId,
      cash_desk_id: cashDeskId,
      region: "Andijon",
      is_active: true
    },
    select: { id: true }
  });
  return created.id;
}

async function main() {
  const dry = !process.argv.includes("--apply");
  const allowProd = process.argv.includes("--allow-prod");
  assertDbTarget(allowProd);

  const namWh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f2-WH" },
    select: { id: true }
  });
  const andWh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "001" },
    select: { id: true }
  });
  if (!namWh || !andWh) throw new Error("ombor yo‘q");
  const andCash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Andijon", mode: "insensitive" } },
    select: { id: true }
  });

  const stray = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: andWh.id,
      order_type: "order",
      status: "delivered",
      client: { warehouse_id: namWh.id }
    },
    select: {
      id: true,
      number: true,
      total_sum: true,
      client_id: true,
      client: { select: { client_code: true, name: true } }
    }
  });

  const touch = new Set<number>();
  let moved = 0;
  if (!dry) {
    for (const o of stray) {
      const bare = (o.client.client_code ?? "").trim();
      if (!bare) continue;
      const targetId = await ensureAndijonClient(
        bare,
        o.client.name,
        andWh.id,
        andCash?.id ?? null
      );
      await prisma.order.update({
        where: { id: o.id },
        data: { client_id: targetId }
      });
      touch.add(o.client_id);
      touch.add(targetId);
      moved += 1;
    }

    // Inactive unmerged Namangan dublikatlarini survivor ga birlashtirish
    const inactive = await prisma.client.findMany({
      where: {
        tenant_id: TENANT,
        warehouse_id: namWh.id,
        is_active: false,
        merged_into_client_id: null,
        client_code: { not: null }
      },
      select: { id: true, client_code: true }
    });
    for (const dead of inactive) {
      const code = dead.client_code!.trim();
      const keep = await prisma.client.findFirst({
        where: {
          tenant_id: TENANT,
          warehouse_id: namWh.id,
          client_code: code,
          is_active: true,
          merged_into_client_id: null,
          NOT: { id: dead.id }
        },
        select: { id: true }
      });
      if (!keep) continue;
      await prisma.$transaction(async (tx) => {
        await consolidateClientBalancesForMerge(tx, TENANT, keep.id, [dead.id]);
        await tx.payment.updateMany({
          where: { tenant_id: TENANT, client_id: dead.id },
          data: { client_id: keep.id }
        });
        await tx.order.updateMany({
          where: { tenant_id: TENANT, client_id: dead.id },
          data: { client_id: keep.id }
        });
        await tx.salesReturn.updateMany({
          where: { tenant_id: TENANT, client_id: dead.id },
          data: { client_id: keep.id }
        });
        await reassignAgentAssignmentsForMerge(tx, TENANT, keep.id, [dead.id]);
        await tx.client.update({
          where: { id: dead.id },
          data: { merged_into_client_id: keep.id, is_active: false }
        });
      });
      touch.add(keep.id);
      touch.add(dead.id);
    }

    const ids = [...touch];
    if (ids.length) {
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
  }

  const after = await prisma.$queryRaw<{ n: string; bal: string }[]>`
    SELECT count(*)::text AS n, coalesce(sum(cb.balance),0)::text AS bal
    FROM clients c
    JOIN client_balances cb ON cb.client_id = c.id AND cb.tenant_id = ${TENANT}
    WHERE c.tenant_id = ${TENANT}
      AND c.warehouse_id = ${namWh.id}
      AND c.merged_into_client_id IS NULL
      AND c.is_active
  `;

  console.log(
    JSON.stringify(
      {
        dry,
        stray: stray.map((o) => ({
          number: o.number,
          sum: String(o.total_sum),
          code: o.client.client_code,
          fromClient: o.client_id
        })),
        moved: dry ? 0 : moved,
        activeNamanganStored: after[0] ?? null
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
