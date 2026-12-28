/**
 * Andijon detail import: vozvrat qatorlari + payment_allocations.
 * npx tsx scripts/repair-andijon-detail-allocations.ts [sales.xlsx] [--dry]
 */
import path from "path";
import { prisma } from "../src/config/database";
import {
  applyAndijonDetailAllocations,
  repairAndijonReturnOrders
} from "./lib/andijon-detail-sales-alloc";
import {
  aggregateDetailOrders,
  parseDetailSalesWorkbook
} from "./lib/andijon-detail-sales-parse";

const DEFAULT_SALES = path.join(
  process.env.USERPROFILE || "",
  "Downloads",
  "Детальный отчёт по продажам (08-12-2026) (2).xlsx"
);

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function main() {
  assertLocal();
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry");
  const salesFile = args.find((a) => !a.startsWith("--")) || DEFAULT_SALES;

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: 1, code: "001" },
    select: { id: true }
  });
  if (!wh) throw new Error("Andijon ombori yo‘q");

  const products = await prisma.product.findMany({
    where: { tenant_id: 1, sell_code: { not: null } },
    select: { id: true, sell_code: true, sku: true, name: true }
  });
  const productBySell = new Map<string, number>();
  for (const p of products) {
    const sc = (p.sell_code ?? "").trim();
    if (!sc) continue;
    if (!productBySell.has(sc) || p.sku !== sc) productBySell.set(sc, p.id);
  }

  const parsed = parseDetailSalesWorkbook(salesFile);
  const orders = aggregateDetailOrders(parsed.lines);

  const repaired = dryRun
    ? { returnsRepaired: 0, returnLines: 0 }
    : await repairAndijonReturnOrders(prisma, orders, productBySell, wh.id);

  const alloc = await applyAndijonDetailAllocations(prisma, wh.id, { dryRun });

  const sample = await prisma.payment.findFirst({
    where: { tenant_id: 1, order: { number: "d0_8470" } },
    select: {
      id: true,
      amount: true,
      note: true,
      order: { select: { number: true, total_sum: true, order_type: true } },
      // allocations via raw
    }
  });
  const sampleAlloc = sample
    ? await prisma.paymentAllocation.findMany({
        where: { payment_id: sample.id },
        select: { order_id: true, amount: true }
      })
    : [];
  const totalAlloc = await prisma.paymentAllocation.count({ where: { tenant_id: 1 } });

  console.log(
    JSON.stringify(
      {
        dryRun,
        salesFile,
        repaired,
        alloc,
        sample: sample ? { ...sample, allocations: sampleAlloc } : null,
        totalAlloc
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
