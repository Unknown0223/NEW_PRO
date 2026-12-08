/**
 * Qoqon batafsil savdo + to‘lov.
 * Lokal: sukut doc prefix `qq_`. Prod: `--doc-prefix ""` (ombor f5-WH ajratadi) + cutoff.
 *
 * npx tsx scripts/complete-qoqon-detail-import.ts [sales.xlsx] [payments.xlsx]
 *   [--dry] [--before-cutoff 2026-12-01] [--doc-prefix qq_] [--no-doc-prefix] [--allow-prod]
 *
 * --allow-prod + QOQON_PROD_APPLY=1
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
  prefixDetailDocIds,
  type DetailOrderAgg,
  type DetailPayment
} from "./lib/andijon-detail-sales-parse";
import { backfillAndijonPaymentTimestamps } from "./lib/andijon-detail-sales-timestamps";
import {
  ANDIJON_LIVE_CUTOFF_DEFAULT,
  shouldImportDetailRowBeforeCutoff
} from "./lib/andijon-live-cutoff.pure";
import {
  QOQON_DOC_PREFIX,
  normalizeQoqonDocId
} from "./lib/salesdoc-branch-doc-prefix.pure";
import {
  isQoqonDebtOrConsignmentPay,
  mapQoqonDetailPriceType,
  qoqonPaymentNote,
  qoqonPaymentTypeFromExcel
} from "./lib/andijon-detail-sales.pure";

function isDebtHint(raw: string | null | undefined): boolean {
  return isQoqonDebtOrConsignmentPay(String(raw ?? ""));
}

const DEFAULT_SALES = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "Детальный отчёт по продажам (09-12-2026).xlsx"
);
const DEFAULT_PAY = path.join(process.env.USERPROFILE || "", "Downloads", "Data export (8).xlsx");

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
  if (local) return { host, local };
  if (!allowProd) throw new Error(`faqat lokal DB yoki --allow-prod: ${host}`);
  if (process.env.QOQON_PROD_APPLY !== "1") {
    throw new Error("prod uchun QOQON_PROD_APPLY=1 kerak");
  }
  return { host, local };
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

  const prefixIx = args.indexOf("--doc-prefix");
  let docPrefix = QOQON_DOC_PREFIX;
  if (args.includes("--no-doc-prefix")) {
    docPrefix = "";
  } else if (prefixIx >= 0) {
    const raw = args[prefixIx + 1];
    docPrefix = raw && !raw.startsWith("--") ? raw : QOQON_DOC_PREFIX;
  } else if (allowProd) {
    docPrefix = "";
  }

  const files = args.filter((a, i) => {
    if (a.startsWith("--")) return false;
    if (cutIx >= 0 && i === cutIx + 1) return false;
    if (prefixIx >= 0 && i === prefixIx + 1) return false;
    return true;
  });
  const salesFile = files[0] || DEFAULT_SALES;
  const payFile = files[1] || DEFAULT_PAY;

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: 1, code: "f5-WH" },
    select: { id: true }
  });
  const cash = await prisma.cashDesk.findFirst({
    where: { tenant_id: 1, name: { contains: "Qoqon", mode: "insensitive" } },
    select: { id: true }
  });
  if (!wh || !cash) throw new Error("Qoqon ombor/kassa yo‘q");

  const parsedRaw = parseDetailSalesWorkbook(salesFile, { dealer: "qoqon" });
  const paysRaw = parseDetailPaymentsWorkbook(payFile);
  for (const line of parsedRaw.lines) {
    line.priceTypeKey = mapQoqonDetailPriceType(line.priceTypeRaw || line.priceTypeKey);
  }
  for (const p of paysRaw.payments) {
    const rawMethod = p.paymentTypeRaw || p.paymentType;
    p.paymentType = qoqonPaymentTypeFromExcel(rawMethod);
    if (!isDebtHint(rawMethod) && isDebtHint(p.tip)) {
      p.paymentType = "Перечисление";
    }
    const note = qoqonPaymentNote({
      paymentTypeRaw: rawMethod,
      tip: p.tip,
      excelComment: p.comment
    });
    if (note) p.comment = note;
  }
  const shaped = docPrefix
    ? prefixDetailDocIds(parsedRaw.lines, paysRaw.payments, docPrefix)
    : { lines: parsedRaw.lines, payments: paysRaw.payments };
  if (docPrefix === QOQON_DOC_PREFIX) {
    for (const line of shaped.lines) {
      line.orderNumber = normalizeQoqonDocId(line.orderNumber);
      line.clientBare = normalizeQoqonDocId(line.clientBare);
      line.clientCodeRaw = normalizeQoqonDocId(line.clientCodeRaw);
    }
    for (const p of shaped.payments) {
      p.number = normalizeQoqonDocId(p.number);
      p.clientBare = normalizeQoqonDocId(p.clientBare);
      p.clientCodeRaw = normalizeQoqonDocId(p.clientCodeRaw);
      if (p.orderNumber) p.orderNumber = normalizeQoqonDocId(p.orderNumber);
    }
  }
  const ordersAll = aggregateDetailOrders(shaped.lines);
  const orders = filterOrdersBeforeCutoff(ordersAll, beforeCutoff);
  const payments = filterPaymentsBeforeCutoff(shaped.payments, beforeCutoff);

  console.log(
    JSON.stringify({
      salesFile,
      payFile,
      beforeCutoff,
      docPrefix: docPrefix || "(none)",
      skippedDealer: parsedRaw.skippedDealer,
      excelOrders: ordersAll.size,
      ordersImport: orders.size,
      excelPayments: shaped.payments.length,
      paymentsImport: payments.length,
      sampleOrder: [...orders.keys()].slice(0, 3),
      samplePay: payments.slice(0, 3).map((p) => p.number)
    })
  );

  const clients = dryRun
    ? { created: 0, existing: 0, assignments: 0 }
    : await ensureAndijonDetailClients(prisma, shaped.lines, {
        warehouseId: wh.id,
        cashDeskId: cash.id,
        agentCodePrefix: "PMQQ",
        defaultRegion: "Qoqon"
      });

  const orderNumberStartsWith = docPrefix || "d0_";
  const apply = await applyAndijonDetailSales(prisma, orders, payments, {
    dryRun,
    warehouseCode: "f5-WH",
    cashNameContains: "Qoqon",
    agentCodePrefix: "PMQQ",
    expeditorBranchContains: "Qoqon",
    orderNumberStartsWith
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
          clients: number;
        }[]
      >`
        SELECT
          (SELECT count(*)::int FROM orders WHERE tenant_id = 1 AND warehouse_id = ${wh.id}) AS orders,
          (SELECT count(*)::int FROM client_payments cp
            WHERE cp.tenant_id = 1 AND cp.deleted_at IS NULL
              AND cp.cash_desk_id = ${cash.id}) AS payments,
          (SELECT count(*)::int FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.tenant_id = 1 AND o.warehouse_id = ${wh.id}) AS items,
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
