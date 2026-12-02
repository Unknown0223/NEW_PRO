/**
 * Excel full sync uchun SQL emit (prod psql uchun).
 * Lokal DB dan align to‘lovlari + cancel order raqamlari olinadi.
 *
 * npx tsx scripts/emit-excel-full-sql.ts [--branch andijon|namangan|qoqon] [xlsx] --out C:/Temp/excel-full-sync.sql
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { prisma } from "../src/config/database";
import { mapSalesDocExcelBalanceRows } from "./lib/salesdoc-excel-balances.pure";
import { primaryExcelAgentCode } from "./lib/salesdoc-excel-agent-sync.pure";
import {
  EXCEL_SYNC_BRANCHES,
  parseExcelSyncBranchArg,
  resolveSalesDocPullRoot
} from "./lib/salesdoc-excel-branch-cfg";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof import("xlsx");
const TENANT = 1;
const BRANCH_ARG = parseExcelSyncBranchArg(process.argv);

const OUT =
  process.argv.includes("--out") &&
  process.argv[process.argv.indexOf("--out") + 1]
    ? process.argv[process.argv.indexOf("--out") + 1]!
    : path.join(
        "C:/Users/UNKNOWN_007/AppData/Local/Temp/excel-full-sync.sql"
      );

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

async function main() {
  const cfg = EXCEL_SYNC_BRANCHES[BRANCH_ARG];
  const file =
    process.argv.find((a) => a.endsWith(".xlsx"))?.trim() || cfg.defaultXlsx;
  if (!file || !fs.existsSync(file)) throw new Error(`missing xlsx: ${file || "(empty)"}`);

  const wb = XLSX.readFile(file);
  const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[wb.SheetNames[0]!],
    { defval: null }
  );
  const excel = mapSalesDocExcelBalanceRows(
    sheetRows,
    Object.keys(sheetRows[0] ?? {})
  ).map((r) => ({ ...r, agentCode: primaryExcelAgentCode(r.agentCode) }));
  const codes = [...new Set(excel.map((r) => r.code.slice(0, 32)))];
  const seenCode = new Set<string>();

  const lines: string[] = ["BEGIN;"];
  for (const row of excel) {
    const code = row.code.slice(0, 32);
    if (seenCode.has(code)) continue;
    seenCode.add(code);
    const bal = (Math.round(row.sd * 100) / 100).toFixed(2);
    lines.push(`
INSERT INTO client_balances (tenant_id, client_id, balance, updated_at)
SELECT ${TENANT}, c.id, ${bal}, NOW()
FROM clients c
WHERE c.tenant_id=${TENANT}
  AND c.client_code='${esc(code)}'
  AND c.merged_into_client_id IS NULL
ON CONFLICT (tenant_id, client_id)
DO UPDATE SET balance=EXCLUDED.balance, updated_at=NOW();`);
    const ac = row.agentCode.trim().toUpperCase();
    if (ac) {
      lines.push(`
UPDATE clients cl
SET agent_id = u.id
FROM users u
WHERE cl.tenant_id=${TENANT}
  AND cl.client_code='${esc(code)}'
  AND cl.merged_into_client_id IS NULL
  AND u.tenant_id=${TENANT}
  AND upper(btrim(u.code))='${esc(ac)}'
  AND (cl.agent_id IS DISTINCT FROM u.id);`);
    }
  }

  const root = resolveSalesDocPullRoot(cfg.folder);
  process.env.SALESDOC_ORDER_PREFIX = cfg.orderPrefix;
  const data = loadSalesDoc(root, cfg.label);
  const sdNums = new Set(
    data.lines
      .filter((l) => codes.includes(l.clientId.slice(0, 32)))
      .map((l) => sdOrderNumber(l.orderId))
  );
  const coverage =
    [...data.lines.map((l) => l.date.slice(0, 10)).filter(Boolean)].sort().at(
      -1
    ) ?? "2026-10-31";

  const localClients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true }
  });
  const ids = localClients.map((c) => c.id);
  const orders = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: ids },
      order_type: "order",
      status: "cancelled",
      comment: { contains: cfg.noteTag }
    },
    select: { number: true }
  });
  const delivered = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: ids },
      order_type: "order",
      status: "delivered"
    },
    select: { number: true, created_at: true }
  });
  const cancelNums = new Set(orders.map((o) => o.number));
  for (const o of delivered) {
    if (sdNums.has(o.number)) continue;
    const day = new Date(o.created_at.getTime() + 5 * 3600_000)
      .toISOString()
      .slice(0, 10);
    if (day > coverage) cancelNums.add(o.number);
  }
  const cancelList = [...cancelNums];
  for (let i = 0; i < cancelList.length; i += 200) {
    const chunk = cancelList.slice(i, i + 200);
    const list = chunk.map((n) => `'${esc(n)}'`).join(",");
    lines.push(`
UPDATE orders o
SET status='cancelled',
    comment=CASE
      WHEN COALESCE(o.comment,'') LIKE '%${esc(cfg.noteTag)}%' THEN o.comment
      ELSE COALESCE(NULLIF(o.comment,''),'') || ' ${esc(cfg.noteTag)}: beyond pull'
    END
WHERE o.tenant_id=${TENANT}
  AND o.order_type='order'
  AND o.status='delivered'
  AND o.number IN (${list});`);
  }

  const aligns = await prisma.payment.findMany({
    where: {
      tenant_id: TENANT,
      number: { startsWith: `${cfg.alignPrefix}-` },
      deleted_at: null,
      client: { client_code: { in: codes } }
    },
    select: {
      number: true,
      client_id: true,
      amount: true,
      entry_kind: true,
      payment_type: true,
      note: true,
      paid_at: true,
      source_created_by: true,
      client: { select: { client_code: true } }
    }
  });
  for (const a of aligns) {
    const code = a.client?.client_code;
    if (!code) continue;
    const amt = Number(a.amount).toFixed(2);
    const paid = (
      a.paid_at ?? new Date(`${coverage}T18:59:00.000Z`)
    ).toISOString();
    const kind = a.entry_kind;
    const ptype = esc(a.payment_type);
    const note = esc(a.note ?? `${cfg.noteTag}: card_net → Excel Общий`);
    const num = esc(a.number!);
    const src = esc(a.source_created_by ?? `${cfg.label} Excel sync`);
    lines.push(`
UPDATE client_payments p
SET amount=${amt},
    entry_kind='${esc(kind)}',
    payment_type='${ptype}',
    note='${note}',
    workflow_status='confirmed',
    paid_at='${paid}'::timestamptz,
    confirmed_at='${paid}'::timestamptz,
    source_created_by='${src}',
    deleted_at=NULL
WHERE p.tenant_id=${TENANT}
  AND p.number='${num}'
  AND p.deleted_at IS NULL;

INSERT INTO client_payments (
  tenant_id, client_id, number, amount, payment_type, note,
  workflow_status, paid_at, confirmed_at, entry_kind, source_created_by, created_at
)
SELECT ${TENANT}, c.id, '${num}', ${amt}, '${ptype}', '${note}',
  'confirmed', '${paid}'::timestamptz, '${paid}'::timestamptz, '${esc(kind)}', '${src}', NOW()
FROM clients c
WHERE c.tenant_id=${TENANT}
  AND c.client_code='${esc(code)}'
  AND c.merged_into_client_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM client_payments p
    WHERE p.tenant_id=${TENANT}
      AND p.client_id=c.id
      AND p.number='${num}'
      AND p.deleted_at IS NULL
  );`);
  }

  lines.push("COMMIT;");
  fs.writeFileSync(OUT, lines.join("\n"), "utf8");
  console.log(
    JSON.stringify(
      {
        branch: BRANCH_ARG,
        out: OUT,
        balances: seenCode.size,
        cancel_orders: cancelList.length,
        align_payments: aligns.length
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
