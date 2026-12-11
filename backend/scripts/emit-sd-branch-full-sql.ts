/**
 * Qoqon/Namangan full sync SQL (prod).
 * Lokalda sync --apply qilingandan keyin ishga tushiring.
 *
 * npx tsx scripts/emit-sd-branch-full-sql.ts --branch qoqon --out C:/Temp/qoqon.sql
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";
import {
  buildClientAgentCodeMap,
  mapSdClientBalanceRows,
  NAMANGAN_AGENT_CODE_ALIASES
} from "./lib/salesdoc-branch-balance-sync.pure";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const TENANT = 1;
const BRANCH_ARG = (() => {
  const i = process.argv.indexOf("--branch");
  return i >= 0 ? process.argv[i + 1]?.trim().toLowerCase() : "";
})();
const OUT =
  process.argv.includes("--out") &&
  process.argv[process.argv.indexOf("--out") + 1]
    ? process.argv[process.argv.indexOf("--out") + 1]!
    : path.join(
        "C:/Users/UNKNOWN_007/AppData/Local/Temp",
        `sd-${BRANCH_ARG || "branch"}-full-sync.sql`
      );

const BRANCHES: Record<
  string,
  {
    folder: string;
    label: string;
    alignPrefix: string;
    noteTag: string;
    orderPrefix: string;
  }
> = {
  qoqon: {
    folder: "qoqon",
    label: "Qoqon",
    alignPrefix: "sd-qoqon-align",
    noteTag: "sd-qoqon-full",
    orderPrefix: "f5-"
  },
  namangan: {
    folder: "namangan",
    label: "Namangan",
    alignPrefix: "sd-namangan-align",
    noteTag: "sd-namangan-full",
    orderPrefix: "f2-"
  }
};

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

function resolveRoot(folder: string): string {
  const direct = path.join("D:/salesdoc-pull", folder);
  if (fs.existsSync(path.join(direct, "02-tovar", "products.json"))) return direct;
  throw new Error(`pull root topilmadi: ${folder}`);
}

async function main() {
  const cfg = BRANCHES[BRANCH_ARG ?? ""];
  if (!cfg) throw new Error("--branch qoqon|namangan kerak");
  const root = resolveRoot(cfg.folder);
  const bal = JSON.parse(
    fs.readFileSync(path.join(root, "06-pul", "client-balances.json"), "utf8")
  ) as { clients?: Array<{ id?: string; balance?: number }> };
  const cli = JSON.parse(
    fs.readFileSync(path.join(root, "03-mijoz", "clients.json"), "utf8")
  ) as { columns?: string[]; rows?: unknown[][] };
  const cols = cli.columns ?? [];
  const agentMap = buildClientAgentCodeMap(
    cli.rows ?? [],
    cols.indexOf("client_id"),
    cols.indexOf("code_agent"),
    NAMANGAN_AGENT_CODE_ALIASES
  );
  const excel = mapSdClientBalanceRows(
    bal.clients ?? [],
    agentMap,
    NAMANGAN_AGENT_CODE_ALIASES
  );
  const codes = excel.map((r) => r.code);

  const lines: string[] = ["BEGIN;"];
  for (const row of excel) {
    const balS = row.sd.toFixed(2);
    lines.push(`
INSERT INTO client_balances (tenant_id, client_id, balance, updated_at)
SELECT ${TENANT}, c.id, ${balS}, NOW()
FROM clients c
WHERE c.tenant_id=${TENANT}
  AND c.client_code='${esc(row.code)}'
  AND c.merged_into_client_id IS NULL
ON CONFLICT (tenant_id, client_id)
DO UPDATE SET balance=EXCLUDED.balance, updated_at=NOW();`);
    if (row.agentCode) {
      lines.push(`
UPDATE clients cl
SET agent_id = u.id
FROM users u
WHERE cl.tenant_id=${TENANT}
  AND cl.client_code='${esc(row.code)}'
  AND cl.merged_into_client_id IS NULL
  AND u.tenant_id=${TENANT}
  AND upper(btrim(u.code))='${esc(row.agentCode)}'
  AND (cl.agent_id IS DISTINCT FROM u.id);`);
    }
  }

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
    select: { id: true }
  });
  const ids = localClients.map((c) => c.id);
  const cancelled = await prisma.order.findMany({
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
  const cancelNums = new Set(cancelled.map((o) => o.number));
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
      deleted_at: null
    },
    select: {
      number: true,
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
    const num = esc(a.number!);
    const kind = esc(a.entry_kind);
    const ptype = esc(a.payment_type);
    const note = esc(a.note ?? `${cfg.noteTag}: card_net → SD karta`);
    const src = esc(a.source_created_by ?? `${cfg.label} SD sync`);
    lines.push(`
UPDATE client_payments p
SET amount=${amt},
    entry_kind='${kind}',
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
  'confirmed', '${paid}'::timestamptz, '${paid}'::timestamptz, '${kind}', '${src}', NOW()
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
        balances: excel.length,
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
