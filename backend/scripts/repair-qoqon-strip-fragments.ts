/**
 * ESKIRGAN: fragmentlarni olib tashlash noto‘g‘ri edi (faqat `f5-` kerak).
 * Tiklash: `npx tsx scripts/repair-qoqon-restore-sd-fragments.ts [--apply]`
 *
 * npx tsx scripts/repair-qoqon-strip-fragments.ts [--apply]
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import { normalizeQoqonDocId } from "./lib/salesdoc-branch-doc-prefix.pure";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function renameUnique(
  kind: "client" | "order" | "payment",
  id: number,
  next: string,
  clashQuery: () => Promise<{ id: number } | null>
): Promise<"renamed" | "merged" | "skip"> {
  if (!next) return "skip";
  const clash = await clashQuery();
  if (clash && clash.id !== id) {
    if (!APPLY) return "merged";
    if (kind === "client") {
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, client_id: id },
        data: { client_id: clash.id }
      });
      await prisma.payment.updateMany({
        where: { tenant_id: TENANT, client_id: id },
        data: { client_id: clash.id }
      });
      await prisma.client.update({
        where: { id },
        data: {
          is_active: false,
          merged_into_client_id: clash.id,
          client_code: `merged_${id}`
        }
      });
    } else if (kind === "order") {
      // raqam to‘qnashsa — eski raqamni texnik qilib qo‘yamiz
      await prisma.order.update({
        where: { id },
        data: { number: `dup_${id}_${next}`.slice(0, 64) }
      });
    } else {
      await prisma.payment.update({
        where: { id },
        data: { number: `dup_${id}_${next}`.slice(0, 64), deleted_at: new Date() }
      });
    }
    return "merged";
  }
  if (!APPLY) return "renamed";
  if (kind === "client") {
    await prisma.client.update({ where: { id }, data: { client_code: next.slice(0, 32) } });
  } else if (kind === "order") {
    await prisma.order.update({ where: { id }, data: { number: next.slice(0, 64) } });
  } else {
    await prisma.payment.update({ where: { id }, data: { number: next.slice(0, 64) } });
  }
  return "renamed";
}

async function main() {
  assertLocal();
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: "f5-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: TENANT, name: { contains: "Qoqon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Qoqon ombor/kassa yo‘q");

  const stats = {
    clientsRenamed: 0,
    clientsMerged: 0,
    ordersRenamed: 0,
    ordersDup: 0,
    paysRenamed: 0,
    paysDup: 0,
    samples: [] as string[]
  };

  const clients = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
    select: { id: true, client_code: true }
  });
  for (const c of clients) {
    const old = c.client_code ?? "";
    if (old.startsWith("merged_")) continue;
    const next = normalizeQoqonDocId(old).slice(0, 32);
    if (!next || next === old) continue;
    if (stats.samples.length < 8) stats.samples.push(`${old} → ${next}`);
    const r = await renameUnique("client", c.id, next, async () =>
      prisma.client.findFirst({
        where: {
          tenant_id: TENANT,
          client_code: next,
          id: { not: c.id },
          merged_into_client_id: null
        },
        select: { id: true }
      })
    );
    if (r === "renamed") stats.clientsRenamed += 1;
    if (r === "merged") stats.clientsMerged += 1;
  }

  const orders = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { id: true, number: true }
  });
  for (const o of orders) {
    const next = normalizeQoqonDocId(o.number).slice(0, 64);
    if (!next || next === o.number) continue;
    const r = await renameUnique("order", o.id, next, async () =>
      prisma.order.findFirst({
        where: {
          tenant_id: TENANT,
          warehouse_id: wh.id,
          number: next,
          id: { not: o.id }
        },
        select: { id: true }
      })
    );
    if (r === "renamed") stats.ordersRenamed += 1;
    if (r === "merged") stats.ordersDup += 1;
  }

  const pays = await prisma.payment.findMany({
    where: { tenant_id: TENANT, cash_desk_id: cash.id, deleted_at: null },
    select: { id: true, number: true }
  });
  for (const p of pays) {
    if (!p.number) continue;
    const next = normalizeQoqonDocId(p.number).slice(0, 64);
    if (!next || next === p.number) continue;
    const r = await renameUnique("payment", p.id, next, async () =>
      prisma.payment.findFirst({
        where: {
          tenant_id: TENANT,
          cash_desk_id: cash.id,
          number: next,
          deleted_at: null,
          id: { not: p.id }
        },
        select: { id: true }
      })
    );
    if (r === "renamed") stats.paysRenamed += 1;
    if (r === "merged") stats.paysDup += 1;
  }

  if (APPLY) {
    const ids = (
      await prisma.client.findMany({
        where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
        select: { id: true }
      })
    ).map((c) => c.id);
    const nets = await loadClientBalanceView(TENANT, ids, "card_net");
    for (const id of ids) {
      const bal = nets.get(id) ?? new Prisma.Decimal(0);
      await prisma.clientBalance.upsert({
        where: { tenant_id_client_id: { tenant_id: TENANT, client_id: id } },
        create: { tenant_id: TENANT, client_id: id, balance: bal },
        update: { balance: bal }
      });
    }
  }

  const sample = await prisma.client.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id, merged_into_client_id: null },
    select: { client_code: true },
    orderBy: { client_code: "asc" },
    take: 8
  });
  const sampleOrd = await prisma.order.findMany({
    where: { tenant_id: TENANT, warehouse_id: wh.id },
    select: { number: true },
    orderBy: { id: "asc" },
    take: 8
  });

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        ...stats,
        afterClients: sample.map((c) => c.client_code),
        afterOrders: sampleOrd.map((o) => o.number)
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
