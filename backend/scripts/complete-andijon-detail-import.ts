/**
 * Andijon detailni to‘liq: yetishmagan mijoz (bare ID) + zakaz/to‘lov + sana + taqsimot.
 * npx tsx scripts/complete-andijon-detail-import.ts [sales.xlsx] [payments.xlsx] [--dry]
 *   [--before-cutoff 2026-12-01] [--allow-prod]
 *
 * --before-cutoff: faqat shu kundan OLDINGI qatorlar (dekabr jonli saqlanadi).
 * --allow-prod + ANDIJON_PROD_APPLY=1: lokal bo‘lmagan DB (docker/prod).
 */
import path from "path";
import { prisma } from "../src/config/database";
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
  type DetailOrderAgg,
  type DetailPayment
} from "./lib/andijon-detail-sales-parse";
import { backfillAndijonPaymentTimestamps } from "./lib/andijon-detail-sales-timestamps";
import { loadLedgerCardNetByClient } from "../src/modules/client-balances/client-balances.ledger";
import { Prisma } from "@prisma/client";
import {
  ANDIJON_LIVE_CUTOFF_DEFAULT,
  shouldImportDetailRowBeforeCutoff
} from "./lib/andijon-live-cutoff.pure";

const DEFAULT_SALES = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "Детальный отчёт по продажам (08-12-2026) (2).xlsx"
);
const DEFAULT_PAY = path.join(process.env.USERPROFILE || "", "Downloads", "Data export (6).xlsx");

function tashkentDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
}

function assertDbTarget(allowProd: boolean) {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (local) return;
  if (!allowProd) throw new Error(`faqat lokal DB yoki --allow-prod: ${host}`);
  if (process.env.ANDIJON_PROD_APPLY !== "1") {
    throw new Error("prod uchun ANDIJON_PROD_APPLY=1 kerak");
  }
}

function filterOrdersBeforeCutoff(
  orders: Map<string, DetailOrderAgg>,
  cutoff: string | null
): Map<string, DetailOrderAgg> {
  if (!cutoff) return orders;
  const out = new Map<string, DetailOrderAgg>();
  for (const [k, o] of orders) {
    if (shouldImportDetailRowBeforeCutoff(tashkentDay(o.createdAt), cutoff)) out.set(k, o);
  }
  return out;
}

function filterPaymentsBeforeCutoff(payments: DetailPayment[], cutoff: string | null): DetailPayment[] {
  if (!cutoff) return payments;
  return payments.filter((p) => {
    if (!p.paidAt) return false;
    return shouldImportDetailRowBeforeCutoff(tashkentDay(p.paidAt), cutoff);
  });
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const dryRun = args.includes("--dry");
  const allowProd = args.includes("--allow-prod");
  assertDbTarget(allowProd);
  const cutIx = args.indexOf("--before-cutoff");
  const beforeCutoff =
    cutIx >= 0
      ? args[cutIx + 1] && !args[cutIx + 1]!.startsWith("--")
        ? args[cutIx + 1]!
        : ANDIJON_LIVE_CUTOFF_DEFAULT
      : null;
  const files = args.filter((a, i) => {
    if (a.startsWith("--")) return false;
    if (cutIx >= 0 && i === cutIx + 1) return false;
    return true;
  });
  const salesFile = files[0] || DEFAULT_SALES;
  const payFile = files[1] || DEFAULT_PAY;

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: 1, code: "001" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: 1, name: { contains: "Andijon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Andijon ombor/kassa yo‘q");

  const parsed = parseDetailSalesWorkbook(salesFile);
  const ordersAll = aggregateDetailOrders(parsed.lines);
  const paysAll = parseDetailPaymentsWorkbook(payFile);
  const orders = filterOrdersBeforeCutoff(ordersAll, beforeCutoff);
  const pays = {
    ...paysAll,
    payments: filterPaymentsBeforeCutoff(paysAll.payments, beforeCutoff)
  };
  console.log(
    JSON.stringify({
      beforeCutoff,
      ordersInExcel: ordersAll.size,
      ordersImport: orders.size,
      paymentsInExcel: paysAll.payments.length,
      paymentsImport: pays.payments.length
    })
  );

  const clients = dryRun
    ? { created: 0, existing: 0, assignments: 0 }
    : await ensureAndijonDetailClients(prisma, parsed.lines, {
        warehouseId: wh.id,
        cashDeskId: cash.id
      });

  const apply = await applyAndijonDetailSales(prisma, orders, pays.payments, { dryRun });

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
    // Prod / cutoff rejimida tenant-wide created_at=paid_at backfill qilinmaydi —
    // dekabr va boshqa filial to‘lovlariga tegmaslik uchun.
    if (!allowProd && !beforeCutoff) {
      timestamps = await backfillAndijonPaymentTimestamps(prisma);
    }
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
          allocs: number;
          clients: number;
          confirmed: number;
        }[]
      >`
        SELECT
          (SELECT count(*)::int FROM orders WHERE tenant_id = 1 AND number LIKE 'd0_%') AS orders,
          (SELECT count(*)::int FROM client_payments WHERE tenant_id = 1 AND deleted_at IS NULL) AS payments,
          (SELECT count(*)::int FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.tenant_id = 1 AND o.number LIKE 'd0_%') AS items,
          (SELECT count(*)::int FROM payment_allocations WHERE tenant_id = 1) AS allocs,
          (SELECT count(*)::int FROM clients WHERE tenant_id = 1 AND warehouse_id = ${wh.id}) AS clients,
          (SELECT count(*)::int FROM client_payments
            WHERE tenant_id = 1 AND deleted_at IS NULL
              AND workflow_status = 'confirmed' AND confirmed_at IS NOT NULL) AS confirmed
      `;

  console.log(
    JSON.stringify(
      {
        dryRun,
        salesFile,
        payFile,
        excel: { orders: orders.size, lines: parsed.lines.length, payments: pays.payments.length },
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
