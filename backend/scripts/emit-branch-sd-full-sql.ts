/**
 * Lokal apply qilingan filial SD full holatidan prod SQL.
 *
 * npx tsx scripts/emit-branch-sd-full-sql.ts --branch qoqon|namangan [--out path]
 */
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/config/database";
import {
  buildClientAgentCodeMap,
  mapSdClientBalanceRows,
  NAMANGAN_AGENT_CODE_ALIASES
} from "./lib/salesdoc-branch-balance-sync.pure";
import {
  excelAlignNumberPrefix,
  sdAlignNumberPrefix
} from "./lib/salesdoc-sd-reconcile.pure";

const TENANT = 1;
const BRANCH_ARG = (() => {
  const i = process.argv.indexOf("--branch");
  return (i >= 0 ? process.argv[i + 1] : "")?.trim().toLowerCase() || "";
})();

const BRANCHES: Record<
  string,
  { folder: "namangan" | "qoqon"; label: string; wh: string; note: string }
> = {
  namangan: {
    folder: "namangan",
    label: "Namangan",
    wh: "f2-WH",
    note: "sd-namangan-full"
  },
  qoqon: {
    folder: "qoqon",
    label: "Qoqon",
    wh: "f5-WH",
    note: "sd-qoqon-full"
  }
};

const OUT =
  process.argv.includes("--out") &&
  process.argv[process.argv.indexOf("--out") + 1]
    ? process.argv[process.argv.indexOf("--out") + 1]!
    : path.join(
        "C:/Users/UNKNOWN_007/AppData/Local/Temp",
        `${BRANCH_ARG || "branch"}-sd-full.sql`
      );

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

async function main() {
  const cfg = BRANCHES[BRANCH_ARG];
  if (!cfg) throw new Error("--branch namangan|qoqon kerak");
  const ALIGN = sdAlignNumberPrefix(cfg.folder);
  const EXCEL_ALIGN = excelAlignNumberPrefix(cfg.folder);
  const root = path.join("D:/salesdoc-pull", cfg.folder);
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
  const codeList = codes.map((c) => `'${esc(c)}'`).join(",");

  const lines: string[] = ["BEGIN;"];
  lines.push(`
UPDATE client_payments p
SET deleted_at=NOW(),
    note=COALESCE(p.note,'') || ' ${esc(cfg.note)}: drop excel-align vs SD'
FROM clients c
WHERE p.tenant_id=${TENANT}
  AND c.tenant_id=${TENANT}
  AND p.client_id=c.id
  AND c.client_code IN (${codeList})
  AND c.merged_into_client_id IS NULL
  AND p.deleted_at IS NULL
  AND p.number LIKE '${esc(EXCEL_ALIGN)}%';`);
  lines.push(`
UPDATE client_payments p
SET deleted_at=NOW(),
    note=COALESCE(p.note,'') || ' ${esc(cfg.note)}: reset SD align before recompute'
FROM clients c
WHERE p.tenant_id=${TENANT}
  AND c.tenant_id=${TENANT}
  AND p.client_id=c.id
  AND c.client_code IN (${codeList})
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

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: cfg.wh },
    select: { id: true }
  });
  // Faqat lokalda ushbu note bilan bekor qilinganlar — Qarzdorlik tegilmaydi
  const cancelled = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh!.id,
      order_type: "order",
      status: "cancelled",
      comment: { contains: cfg.note }
    },
    select: { number: true }
  });
  const cancelList = [...new Set(cancelled.map((o) => o.number))];
  for (let i = 0; i < cancelList.length; i += 200) {
    const chunk = cancelList.slice(i, i + 200);
    const list = chunk.map((n) => `'${esc(n)}'`).join(",");
    lines.push(`
UPDATE orders o
SET status='cancelled',
    comment=CASE
      WHEN COALESCE(o.comment,'') LIKE '%${esc(cfg.note)}%' THEN o.comment
      ELSE COALESCE(NULLIF(o.comment,''),'') || ' ${esc(cfg.note)}: not in sale-lines'
    END
WHERE o.tenant_id=${TENANT}
  AND o.warehouse_id=(SELECT id FROM warehouses WHERE tenant_id=${TENANT} AND code='${esc(cfg.wh)}' LIMIT 1)
  AND o.order_type='order'
  AND o.status='delivered'
  AND COALESCE(o.comment,'') IS DISTINCT FROM 'Qarzdorlik 2025'
  AND o.number IN (${list});`);
  }

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true }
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
    const paid = (
      a.paid_at ?? new Date("2026-11-30T18:59:00.000Z")
    ).toISOString();
    const num = esc(a.number!);
    const kind = esc(a.entry_kind);
    const ptype = esc(a.payment_type);
    const note = esc(a.note ?? `${cfg.note}: card_net → SD karta`);
    const src = esc(a.source_created_by ?? `${cfg.label} SD full reconcile`);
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
        branch: BRANCH_ARG,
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
