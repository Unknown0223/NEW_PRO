/**
 * Excel «Балансы клиентов» FARQ faylidan SALES DOKTOR kartasini SA ga yozadi.
 *
 * npx tsx scripts/sync-client-balances-from-excel.ts [path-to-xlsx]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");

const TENANT = 1;
const DEFAULT_XLSX = "C:/Users/UNKNOWN_007/Downloads/balansy-klientov-2026-12-02.xlsx";

type Row = { code: string; name: string; arena: number; sd: number; farq: number };

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function loadExcel(file: string): Row[] {
  if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
  const wb = XLSX.readFile(file);
  const sheet = wb.Sheets[wb.SheetNames[0]!];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });
  if (!rows.length) return [];
  const cols = Object.keys(rows[0]!);
  const arenaCol = cols.find((c) => c.includes("AREN"));
  const sdCol = cols.find((c) => c.includes("DOKTOR"));
  const farqCol = cols.find((c) => c.includes("FARQ"));
  const idCol = cols.find((c) => c.includes("клиент") || c.toLowerCase().includes("id")) ?? "Ид клиента";
  const nameCol = cols.find((c) => c === "Клиент") ?? "Клиент";
  if (!sdCol) throw new Error(`no SALES DOKTOR column in ${cols.join("|")}`);

  return rows
    .map((r) => {
      const code = String(r[idCol] ?? "").trim();
      return {
        code,
        name: String(r[nameCol] ?? "").trim(),
        arena: num(arenaCol ? r[arenaCol] : 0),
        sd: num(r[sdCol]),
        farq: num(farqCol ? r[farqCol] : 0)
      };
    })
    .filter((r) => r.code.length > 0);
}

async function main() {
  const file = process.argv[2]?.trim() || DEFAULT_XLSX;
  const rows = loadExcel(file);
  const withFarq = rows.filter((r) => r.farq !== 0);
  console.log(JSON.stringify({ file, total: rows.length, farq: withFarq.length }, null, 2));

  let updated = 0;
  let missing = 0;
  const samples: Array<{ code: string; before: number; after: number }> = [];

  for (const row of rows) {
    const client = await prisma.client.findFirst({
      where: { tenant_id: TENANT, client_code: row.code.slice(0, 32), merged_into_client_id: null },
      select: { id: true }
    });
    if (!client) {
      missing += 1;
      continue;
    }
    const bal = new Prisma.Decimal((Math.round(row.sd * 100) / 100).toFixed(2));
    const prev = await prisma.clientBalance.findUnique({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: client.id } },
      select: { balance: true }
    });
    await prisma.clientBalance.upsert({
      where: { tenant_id_client_id: { tenant_id: TENANT, client_id: client.id } },
      create: { tenant_id: TENANT, client_id: client.id, balance: bal },
      update: { balance: bal, updated_at: new Date() }
    });
    updated += 1;
    if (row.farq !== 0 && samples.length < 12) {
      samples.push({
        code: row.code,
        before: prev ? Number(prev.balance) : 0,
        after: Number(bal)
      });
    }
  }

  // Spot-check d8_20
  const d8 = await prisma.client.findFirst({
    where: { tenant_id: TENANT, client_code: "d8_20" },
    select: { id: true, name: true, client_balances: { select: { balance: true }, take: 1 } }
  });

  console.log(
    JSON.stringify(
      {
        updated,
        missing,
        samples,
        d8_20: d8
          ? { id: d8.id, name: d8.name, balance: d8.client_balances[0]?.balance?.toString() ?? null }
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
