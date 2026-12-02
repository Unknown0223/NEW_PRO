/**
 * Lokal apply qilingan Namangan SD full holatidan prod SQL.
 *
 * npx tsx scripts/emit-namangan-sd-full-sql.ts --out C:/Temp/namangan-sd-full.sql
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
import {
  excelAlignNumberPrefix,
  sdAlignNumberPrefix
} from "./lib/salesdoc-sd-reconcile.pure";

const TENANT = 1;
const BRANCH = "namangan";
const LABEL = "Namangan";
const ORDER_PREFIX = "f2-";
const WH = "f2-WH";
const NOTE = "sd-namangan-full";
const ALIGN = sdAlignNumberPrefix("namangan");
const EXCEL_ALIGN = excelAlignNumberPrefix("namangan");
const OUT =
  process.argv.includes("--out") &&
  process.argv[process.argv.indexOf("--out") + 1]
    ? process.argv[process.argv.indexOf("--out") + 1]!
    : path.join(
        "C:/Users/UNKNOWN_007/AppData/Local/Temp",
        "namangan-sd-full.sql"
      );

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

async function main() {
  const root = path.join("D:/salesdoc-pull", BRANCH);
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
  const rows = mapSdClientBalanceRows(
    bal.clients ?? [],
    agentMap,
    NAMANGAN_AGENT_CODE_ALIASES
  );
  const codes = rows.map((r) => r.code);

  process.env.SALESDOC_ORDER_PREFIX = ORDER_PREFIX;
  const data = loadSalesDoc(root, LABEL);
  const sdNums = new Set(data.lines.map((l) => sdOrderNumber(l.orderId)));

  const lines: string[] = ["BEGIN;"];

  // Soft-delete conflicting aligns
  lines.push(`
UPDATE client_payments p
SET deleted_at=NOW(),
    note=COALESCE(p.note,'') || ' ${esc(NOTE)}: drop excel-align vs SD'
FROM clients c
WHERE p.tenant_id=${TENANT}
  AND c.tenant_id=${TENANT}
  AND p.client_id=c.id
  AND c.client_code IN (${codes.map((c) => `'${esc(c)}'`).join(",")})
  AND c.merged_into_client_id IS NULL
  AND p.deleted_at IS NULL
  AND p.number LIKE '${esc(EXCEL_ALIGN)}%';`);

  lines.push(`
UPDATE client_payments p
SET deleted_at=NOW(),
    note=COALESCE(p.note,'') || ' ${esc(NOTE)}: reset SD align before recompute'
FROM clients c
WHERE p.tenant_id=${TENANT}
  AND c.tenant_id=${TENANT}
  AND p.client_id=c.id
  AND c.client_code IN (${codes.map((c) => `'${esc(c)}'`).join(",")})
  AND c.merged_into_client_id IS NULL
  AND p.deleted_at IS NULL
  AND p.number LIKE '${esc(ALIGN)}%';`);

  for (const row of rows) {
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

  // Orphan cancel from local cancelled with note
  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: WH },
    select: { id: true }
  });
  const cancelled = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh!.id,
      order_type: "order",
      status: "cancelled",
      comment: { contains: NOTE }
    },
    select: { number: true }
  });
  // Also any delivered not in SD (safety)
  const delivered = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh!.id,
      order_type: "order",
      status: "delivered"
    },
    select: { number: true }
  });
  const cancelSet = new Set(cancelled.map((o) => o.number));
  for (const o of delivered) {
    if (!sdNums.has(o.number)) cancelSet.add(o.number);
  }
  const cancelList = [...cancelSet];
  for (let i = 0; i < cancelList.length; i += 200) {
    const chunk = cancelList.slice(i, i + 200);
    const list = chunk.map((n) => `'${esc(n)}'`).join(",");
    lines.push(`
UPDATE orders o
SET status='cancelled',
    comment=CASE
      WHEN COALESCE(o.comment,'') LIKE '%${esc(NOTE)}%' THEN o.comment
      ELSE COALESCE(NULLIF(o.comment,''),'') || ' ${esc(NOTE)}: not in sale-lines'
    END
WHERE o.tenant_id=${TENANT}
  AND o.warehouse_id=(SELECT id FROM warehouses WHERE tenant_id=${TENANT} AND code='${esc(WH)}' LIMIT 1)
  AND o.order_type='order'
  AND o.status='delivered'
  AND o.number IN (${list});`);
  }

  // Expeditor assignments from local
  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true, agent_id: true }
  });
  const assigns = await prisma.clientAgentAssignment.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: clients.map((c) => c.id) },
      slot: 1,
      expeditor_user_id: { not: null }
    },
    select: {
      client_id: true,
      agent_id: true,
      expeditor_user_id: true,
      client: { select: { client_code: true } }
    }
  });
  const expUsers = await prisma.user.findMany({
    where: {
      tenant_id: TENANT,
      id: {
        in: [
          ...new Set(
            assigns
              .flatMap((a) => [a.agent_id, a.expeditor_user_id])
              .filter((x): x is number => x != null)
          )
        ]
      }
    },
    select: { id: true, code: true, name: true, role: true }
  });
  const userById = new Map(expUsers.map((u) => [u.id, u]));
  for (const a of assigns) {
    const code = a.client.client_code;
    if (!code || a.expeditor_user_id == null) continue;
    const exp = userById.get(a.expeditor_user_id);
    if (!exp?.code && !exp?.name) continue;
    const agent = a.agent_id != null ? userById.get(a.agent_id) : null;
    const expSelect = exp.code
      ? `(SELECT u.id FROM users u WHERE u.tenant_id=${TENANT} AND upper(btrim(u.code))='${esc(exp.code.trim().toUpperCase())}' ORDER BY CASE WHEN u.is_active THEN 0 ELSE 1 END, u.id LIMIT 1)`
      : `(SELECT u.id FROM users u WHERE u.tenant_id=${TENANT} AND lower(btrim(u.name))='${esc((exp.name ?? "").trim().toLowerCase())}' AND u.role IN ('expeditor','agent') ORDER BY CASE WHEN u.is_active THEN 0 ELSE 1 END, u.id LIMIT 1)`;
    const agentSelect = agent?.code
      ? `(SELECT u.id FROM users u WHERE u.tenant_id=${TENANT} AND upper(btrim(u.code))='${esc(agent.code.trim().toUpperCase())}' ORDER BY CASE WHEN u.is_active THEN 0 ELSE 1 END, u.id LIMIT 1)`
      : agent?.name
        ? `(SELECT u.id FROM users u WHERE u.tenant_id=${TENANT} AND lower(btrim(u.name))='${esc(agent.name.trim().toLowerCase())}' AND u.role IN ('agent','expeditor') ORDER BY CASE WHEN u.is_active THEN 0 ELSE 1 END, u.id LIMIT 1)`
        : "NULL";
    lines.push(`
INSERT INTO client_agent_assignments (
  tenant_id, client_id, slot, agent_id, expeditor_user_id,
  auto_assign_status, lock_type, created_at, updated_at
)
SELECT ${TENANT}, c.id, 1, ${agentSelect}, ${expSelect},
  'assigned', 'none', NOW(), NOW()
FROM clients c
WHERE c.tenant_id=${TENANT}
  AND c.client_code='${esc(code)}'
  AND c.merged_into_client_id IS NULL
  AND ${expSelect} IS NOT NULL
ON CONFLICT (client_id, slot)
DO UPDATE SET
  expeditor_user_id=EXCLUDED.expeditor_user_id,
  agent_id=COALESCE(EXCLUDED.agent_id, client_agent_assignments.agent_id),
  updated_at=NOW();`);
  }

  // Fresh SD aligns from local
  const aligns = await prisma.payment.findMany({
    where: {
      tenant_id: TENANT,
      number: { startsWith: `${ALIGN}-` },
      deleted_at: null,
      client_id: { in: clients.map((c) => c.id) }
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
    const paid = (a.paid_at ?? new Date("2026-10-24T18:59:00.000Z")).toISOString();
    const num = esc(a.number!);
    const kind = esc(a.entry_kind);
    const ptype = esc(a.payment_type);
    const note = esc(a.note ?? `${NOTE}: card_net → SD karta`);
    const src = esc(a.source_created_by ?? "Namangan SD full reconcile");
    lines.push(`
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
        out: OUT,
        balances: rows.length,
        cancel_orders: cancelList.length,
        expeditors: assigns.length,
        aligns: aligns.length,
        bytes: fs.statSync(OUT).size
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
