/**
 * Namangan batafsil savdo + to‘lov (barcha ID = nm_ prefiks).
 * Ketma-ketlik: mijozlar oldindan (UpdateExport) → savdo → to‘lov → alloc.
 *
 * npx tsx scripts/complete-namangan-detail-import.ts [sales.xlsx] [payments.xlsx] [--dry]
 */
import path from "path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";
import { applyAndijonDetailSales } from "./lib/andijon-detail-sales-apply";
import {
  applyAndijonDetailAllocations,
  repairAndijonReturnOrders
} from "./lib/andijon-detail-sales-alloc";
import { ensureAndijonDetailClients } from "./lib/andijon-detail-sales-clients";
import {
  aggregateDetailOrders,
  parseDetailPaymentsWorkbook,
  parseDetailSalesWorkbook,
  prefixDetailDocIds
} from "./lib/andijon-detail-sales-parse";
import { backfillAndijonPaymentTimestamps } from "./lib/andijon-detail-sales-timestamps";
import { NAMANGAN_DOC_PREFIX } from "./lib/salesdoc-branch-doc-prefix.pure";

const DEFAULT_SALES = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "Детальный отчёт по продажам (08-12-2026) (3).xlsx"
);
const DEFAULT_PAY = path.join(process.env.USERPROFILE || "", "Downloads", "Data export (7).xlsx");

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function main() {
  assertLocal();
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const dryRun = args.includes("--dry");
  const files = args.filter((a) => !a.startsWith("--"));
  const salesFile = files[0] || DEFAULT_SALES;
  const payFile = files[1] || DEFAULT_PAY;

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: 1, code: "f2-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: 1, name: { contains: "Namangan", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Namangan ombor/kassa yo‘q");

  const parsedRaw = parseDetailSalesWorkbook(salesFile, { dealer: "namangan" });
  const paysRaw = parseDetailPaymentsWorkbook(payFile);
  const prefixed = prefixDetailDocIds(parsedRaw.lines, paysRaw.payments, NAMANGAN_DOC_PREFIX);
  const orders = aggregateDetailOrders(prefixed.lines);
  const payments = prefixed.payments;

  console.log(
    JSON.stringify({
      salesFile,
      payFile,
      prefix: NAMANGAN_DOC_PREFIX,
      skippedDealer: parsedRaw.skippedDealer,
      excelLines: prefixed.lines.length,
      excelOrders: orders.size,
      excelPayments: payments.length,
      sampleOrder: [...orders.keys()].slice(0, 3),
      samplePay: payments.slice(0, 3).map((p) => p.number)
    })
  );

  const clients = dryRun
    ? { created: 0, existing: 0, assignments: 0 }
    : await ensureAndijonDetailClients(prisma, prefixed.lines, {
        warehouseId: wh.id,
        cashDeskId: cash.id,
        agentCodePrefix: "PMNAM",
        defaultRegion: "Namangan"
      });

  const apply = await applyAndijonDetailSales(prisma, orders, payments, {
    dryRun,
    warehouseCode: "f2-WH",
    cashNameContains: "Namangan",
    agentCodePrefix: "PMNAM",
    expeditorBranchContains: "Namang",
    orderNumberStartsWith: NAMANGAN_DOC_PREFIX
  });

  let repaired = { returnsRepaired: 0, returnLines: 0 };
  let alloc = null as Awaited<ReturnType<typeof applyAndijonDetailAllocations>> | null;
  let timestamps = { updated: 0 };
  if (!dryRun) {
    const products = await prisma.product.findMany({
      where: { tenant_id: 1, sell_code: { not: null } },
      select: { id: true, sell_code: true, sku: true }
    });
    const productBySell = new Map<string, number>();
    for (const p of products) {
      const sc = (p.sell_code ?? "").trim();
      if (!sc) continue;
      if (!productBySell.has(sc) || p.sku !== sc) productBySell.set(sc, p.id);
    }
    repaired = await repairAndijonReturnOrders(prisma, orders, productBySell, wh.id);
    timestamps = await backfillAndijonPaymentTimestamps(prisma);
    alloc = await applyAndijonDetailAllocations(prisma, wh.id);

    const fromWh = await prisma.client.findMany({
      where: { tenant_id: 1, warehouse_id: wh.id },
      select: { id: true }
    });
    const fromOrd = await prisma.order.findMany({
      where: { tenant_id: 1, warehouse_id: wh.id },
      distinct: ["client_id"],
      select: { client_id: true }
    });
    const balIds = [
      ...new Set([...fromWh.map((c) => c.id), ...fromOrd.map((o) => o.client_id)])
    ];
    const nets = await loadLedgerCardNetByClient(1, balIds);
    for (const id of balIds) {
      const bal = nets.get(id) ?? new Prisma.Decimal(0);
      await prisma.clientBalance.upsert({
        where: { tenant_id_client_id: { tenant_id: 1, client_id: id } },
        create: { tenant_id: 1, client_id: id, balance: bal },
        update: { balance: bal }
      });
    }
  }

  const verify = dryRun
    ? null
    : await prisma.$queryRaw<
        {
          orders: number;
          payments: number;
          items: number;
          clients: number;
        }[]
      >`
        SELECT
          (SELECT count(*)::int FROM orders WHERE tenant_id = 1 AND number LIKE 'nm_%') AS orders,
          (SELECT count(*)::int FROM client_payments
            WHERE tenant_id = 1 AND deleted_at IS NULL AND number LIKE 'nm_%') AS payments,
          (SELECT count(*)::int FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.tenant_id = 1 AND o.number LIKE 'nm_%') AS items,
          (SELECT count(*)::int FROM clients WHERE tenant_id = 1 AND warehouse_id = ${wh.id}) AS clients
      `;

  console.log(
    JSON.stringify(
      {
        dryRun,
        clients,
        apply,
        repaired,
        timestamps,
        alloc,
        verify: verify?.[0] ?? null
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
