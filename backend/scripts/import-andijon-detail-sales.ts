/**
 * Andijon batafsil savdo + Data export to‘lovlarini lokal DB ga yozadi.
 * npx tsx scripts/import-andijon-detail-sales.ts [sales.xlsx] [payments.xlsx] [--dry]
 */
import path from "path";
import { prisma } from "../src/config/database";
import { applyAndijonDetailSales } from "./lib/andijon-detail-sales-apply";
import {
  applyAndijonDetailAllocations,
  repairAndijonReturnOrders
} from "./lib/andijon-detail-sales-alloc";
import {
  aggregateDetailOrders,
  parseDetailPaymentsWorkbook,
  parseDetailSalesWorkbook
} from "./lib/andijon-detail-sales-parse";

const DEFAULT_SALES = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "Детальный отчёт по продажам (08-12-2026) (2).xlsx"
);
const DEFAULT_PAY = path.join(process.env.USERPROFILE || "", "Downloads", "Data export (6).xlsx");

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

  console.log(JSON.stringify({ salesFile, payFile, dryRun }, null, 2));

  const parsed = parseDetailSalesWorkbook(salesFile);
  const orders = aggregateDetailOrders(parsed.lines);
  const pays = parseDetailPaymentsWorkbook(payFile);

  const stats = await applyAndijonDetailSales(prisma, orders, pays.payments, { dryRun });

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: 1, code: "001" },
    select: { id: true }
  });
  let repaired = { returnsRepaired: 0, returnLines: 0 };
  let alloc = null as Awaited<ReturnType<typeof applyAndijonDetailAllocations>> | null;
  if (wh && !dryRun) {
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
    alloc = await applyAndijonDetailAllocations(prisma, wh.id);
  }

  const verify = dryRun
    ? null
    : await prisma.$queryRaw<{ orders: number; payments: number; items: number; bonus: number; allocs: number }[]>`
        SELECT
          (SELECT count(*)::int FROM orders WHERE tenant_id = 1 AND number LIKE 'd0_%') AS orders,
          (SELECT count(*)::int FROM client_payments WHERE tenant_id = 1 AND deleted_at IS NULL) AS payments,
          (SELECT count(*)::int FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.tenant_id = 1 AND o.number LIKE 'd0_%' AND oi.is_bonus = false) AS items,
          (SELECT count(*)::int FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.tenant_id = 1 AND o.number LIKE 'd0_%' AND oi.is_bonus = true) AS bonus,
          (SELECT count(*)::int FROM payment_allocations WHERE tenant_id = 1) AS allocs
      `;

  console.log(
    JSON.stringify(
      {
        sales: {
          lines: parsed.lines.length,
          uniqueOrders: orders.size,
          skippedDealer: parsed.skippedDealer,
          skippedNoOrder: parsed.skippedNoOrder
        },
        paymentsFile: {
          rows: pays.payments.length,
          skippedNoId: pays.skippedNoId,
          skippedNonPositive: pays.skippedNonPositive
        },
        apply: stats,
        repaired,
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
