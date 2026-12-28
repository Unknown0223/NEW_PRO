/**
 * SalesDoc «Балансы клиентов» Excel → SA `client_balances`.
 * Qo‘llab-quvvatlaydi: FARQ (SALES DOKTOR) va Общий export.
 *
 * npx tsx scripts/sync-client-balances-from-excel.ts [path-to-xlsx]
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { mapSalesDocExcelBalanceRows } from "./lib/salesdoc-excel-balances.pure";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const DEFAULT_XLSX =
  "C:/Users/UNKNOWN_007/Downloads/balansy-klientov-2026-12-02-2146.xlsx";

function loadExcel(file: string) {
  if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
  const wb = XLSX.readFile(file);
  const sheet = wb.Sheets[wb.SheetNames[0]!];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null
  });
  if (!rows.length) return [] as ReturnType<typeof mapSalesDocExcelBalanceRows>;
  const cols = Object.keys(rows[0]!);
  return mapSalesDocExcelBalanceRows(rows, cols);
}

async function main() {
  const file = process.argv[2]?.trim() || DEFAULT_XLSX;
  const rows = loadExcel(file);
  const sourceCol = rows[0]?.sourceCol ?? null;
  const withFarq = rows.filter((r) => r.farq !== 0);
  console.log(
    JSON.stringify(
      {
        file,
        total: rows.length,
        sourceCol,
        farq_nonzero: withFarq.length
      },
      null,
      2
    )
  );

  let updated = 0;
  let missing = 0;
  let changed = 0;
  const samples: Array<{ code: string; before: number; after: number }> = [];

  for (const row of rows) {
    const client = await prisma.client.findFirst({
      where: {
        tenant_id: TENANT,
        client_code: row.code.slice(0, 32),
        merged_into_client_id: null
      },
      select: { id: true }
    });
    if (!client) {
      missing += 1;
      continue;
    }
    const bal = new Prisma.Decimal((Math.round(row.sd * 100) / 100).toFixed(2));
    const prev = await prisma.clientBalance.findUnique({
      where: {
        tenant_id_client_id: { tenant_id: TENANT, client_id: client.id }
      },
      select: { balance: true }
    });
    const before = prev ? Number(prev.balance) : 0;
    await prisma.clientBalance.upsert({
      where: {
        tenant_id_client_id: { tenant_id: TENANT, client_id: client.id }
      },
      create: { tenant_id: TENANT, client_id: client.id, balance: bal },
      update: { balance: bal, updated_at: new Date() }
    });
    updated += 1;
    if (Math.abs(before - Number(bal)) >= 0.02) {
      changed += 1;
      if (samples.length < 15) {
        samples.push({ code: row.code, before, after: Number(bal) });
      }
    }
  }

  const d8 = await prisma.client.findFirst({
    where: { tenant_id: TENANT, client_code: "d8_20" },
    select: {
      id: true,
      name: true,
      client_balances: { select: { balance: true }, take: 1 }
    }
  });

  console.log(
    JSON.stringify(
      {
        updated,
        changed,
        missing,
        samples,
        d8_20: d8
          ? {
              id: d8.id,
              name: d8.name,
              balance: d8.client_balances[0]?.balance?.toString() ?? null
            }
          : null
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
