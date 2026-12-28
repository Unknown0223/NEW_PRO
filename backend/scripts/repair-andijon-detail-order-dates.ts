/**
 * Batafsil savdo Excel: Дата доставки (yoki отгрузка) → orders.created_at.
 * SD mijoz balansidagi zakaz sanasiga moslash.
 *
 * npx tsx scripts/repair-andijon-detail-order-dates.ts [sales.xlsx] [--dry]
 */
import path from "path";
import { prisma } from "../src/config/database";
import {
  aggregateDetailOrders,
  parseDetailSalesWorkbook
} from "./lib/andijon-detail-sales-parse";

function assertLocal() {
  const host = (process.env.DATABASE_URL ?? "").replace(/^.*@/, "").split("/")[0] ?? "";
  if (!host.startsWith("localhost:") && !host.startsWith("127.0.0.1:")) {
    throw new Error(`faqat lokal DB: ${host}`);
  }
}

async function main() {
  assertLocal();
  const args = process.argv.slice(2).filter((a) => a !== "--");
  const dry = args.includes("--dry");
  const file =
    args.find((a) => !a.startsWith("--")) ||
    path.join(
      process.env.USERPROFILE || "",
      "Downloads",
      "Детальный отчёт по продажам (08-12-2026) (2).xlsx"
    );

  const parsed = parseDetailSalesWorkbook(file);
  const orders = aggregateDetailOrders(parsed.lines);
  const byNumber = new Map(
    [...orders.values()].map((o) => [o.number, o.createdAt] as const)
  );

  const existing = await prisma.order.findMany({
    where: { tenant_id: 1, number: { in: [...byNumber.keys()] } },
    select: { id: true, number: true, created_at: true }
  });

  const fixIds: number[] = [];
  const fixAts: Date[] = [];
  const samples: Array<{ number: string; before: string; after: string }> = [];
  let same = 0;

  for (const row of existing) {
    const at = byNumber.get(row.number);
    if (!at) continue;
    if (Math.abs(row.created_at.getTime() - at.getTime()) <= 1000) {
      same += 1;
      continue;
    }
    if (samples.length < 8) {
      samples.push({
        number: row.number,
        before: row.created_at.toISOString(),
        after: at.toISOString()
      });
    }
    fixIds.push(row.id);
    fixAts.push(at);
  }

  if (!dry) {
    for (let i = 0; i < fixIds.length; i += 500) {
      const ids = fixIds.slice(i, i + 500);
      const ats = fixAts.slice(i, i + 500);
      await prisma.$executeRaw`
        UPDATE orders AS o
        SET created_at = m.at
        FROM unnest(${ids}::int[], ${ats}::timestamptz[]) AS m(id, at)
        WHERE o.id = m.id AND o.tenant_id = 1
      `;
    }
  }

  console.log(
    JSON.stringify(
      {
        file,
        dry,
        excelOrders: orders.size,
        matchedInDb: existing.length,
        repaired: fixIds.length,
        unchanged: same,
        samples
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
