/**
 * Data export (6) dan to‘lov sanalarini qayta yozadi:
 * Дата оплаты + Дата создания soati → paid_at / created_at.
 *
 * npx tsx scripts/repair-andijon-detail-payment-dates.ts [payments.xlsx] [--dry]
 */
import path from "path";
import { prisma } from "../src/config/database";
import { parseDetailPaymentsWorkbook } from "./lib/andijon-detail-sales-parse";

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
    path.join(process.env.USERPROFILE || "", "Downloads", "Data export (6).xlsx");

  const { payments } = parseDetailPaymentsWorkbook(file);
  const byNumber = new Map(payments.filter((p) => p.paidAt).map((p) => [p.number, p.paidAt!] as const));

  const existing = await prisma.payment.findMany({
    where: {
      tenant_id: 1,
      deleted_at: null,
      number: { in: [...byNumber.keys()] }
    },
    select: { id: true, number: true, paid_at: true, client_id: true }
  });

  let repaired = 0;
  let same = 0;
  const samples: Array<{ number: string; before: string | null; after: string }> = [];
  const fixIds: number[] = [];
  const fixAts: Date[] = [];

  for (const row of existing) {
    if (!row.number) continue;
    const at = byNumber.get(row.number);
    if (!at) continue;
    const prev = row.paid_at?.getTime() ?? 0;
    if (Math.abs(prev - at.getTime()) <= 1000) {
      same += 1;
      continue;
    }
    if (samples.length < 8) {
      samples.push({
        number: row.number,
        before: row.paid_at?.toISOString() ?? null,
        after: at.toISOString()
      });
    }
    fixIds.push(row.id);
    fixAts.push(at);
    repaired += 1;
  }

  if (!dry) {
    for (let i = 0; i < fixIds.length; i += 500) {
      const ids = fixIds.slice(i, i + 500);
      const ats = fixAts.slice(i, i + 500);
      await prisma.$executeRaw`
        UPDATE client_payments AS p
        SET
          paid_at = m.at,
          created_at = m.at,
          confirmed_at = m.at,
          received_at = m.at
        FROM unnest(${ids}::int[], ${ats}::timestamptz[]) AS m(id, at)
        WHERE p.id = m.id AND p.tenant_id = 1
      `;
    }
  }

  console.log(
    JSON.stringify(
      {
        file,
        dry,
        excelPayments: payments.length,
        matchedInDb: existing.length,
        repaired,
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
