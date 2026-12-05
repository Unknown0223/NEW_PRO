/**
 * Read-only audit: SalesDoc pull ↔ DB (Andijon/Namangan/Qoqon).
 * Balances, missing clients, agent link, expeditor on recent orders.
 *
 * Usage:
 *   node scripts/audit-branch-sd-clients.mjs
 *   DATABASE_URL=... node scripts/audit-branch-sd-clients.mjs
 *
 * Pull root: SALESDOC_PULL_ROOT or D:/salesdoc-pull
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "D:/salesdoc-pull";
const DATABASE_URL =
  process.env.DATABASE_URL?.trim() ||
  "postgresql://postgres:0223@localhost:15432/savdo_aksit";

const BRANCHES = [
  { dir: "andijon", branch: "Andijon", wh: "001" },
  { dir: "namangan", branch: "Namangan", wh: "f2-WH" },
  { dir: "qoqon", branch: "Qoqon", wh: "f5-WH" }
];

function loadBalances(dir) {
  const file = path.join(ROOT, dir, "06-pul", "client-balances.json");
  if (!fs.existsSync(file)) return { file, mtime: null, rows: [] };
  const st = fs.statSync(file);
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  const rows = (parsed.clients || [])
    .filter((c) => c?.id && Number.isFinite(Number(c.balance)))
    .map((c) => ({
      code: String(c.id).slice(0, 32),
      balance: Math.round(Number(c.balance) * 100) / 100
    }));
  return { file, mtime: st.mtime.toISOString(), rows };
}

function money(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

async function auditBranch(client, b) {
  const sd = loadBalances(b.dir);
  const wh = await client.query(
    `SELECT id, name, code FROM warehouses WHERE tenant_id=1 AND code=$1 LIMIT 1`,
    [b.wh]
  );
  if (!wh.rows[0]) {
    return { branch: b.branch, error: "warehouse_missing", sd };
  }
  const whId = wh.rows[0].id;

  const dbClients = await client.query(
    `SELECT c.id, c.client_code, c.name, c.agent_id, c.is_active,
            cb.balance AS card_balance
     FROM clients c
     LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
     WHERE c.tenant_id=1
       AND c.warehouse_id=$1
       AND c.merged_into_client_id IS NULL`,
    [whId]
  );

  const byCode = new Map();
  for (const r of dbClients.rows) {
    const code = String(r.client_code || "").slice(0, 32).toLowerCase();
    if (!code) continue;
    if (!byCode.has(code)) byCode.set(code, []);
    byCode.get(code).push(r);
  }

  let matched = 0;
  let balOk = 0;
  let balMismatch = 0;
  let sdMissingInDb = 0;
  let noAgent = 0;
  const mismatches = [];
  const missing = [];

  for (const row of sd.rows) {
    const list = byCode.get(row.code.toLowerCase()) || [];
    if (!list.length) {
      sdMissingInDb += 1;
      if (missing.length < 25) missing.push({ code: row.code, sd: row.balance });
      continue;
    }
    matched += 1;
    const db = list[0];
    const dbBal = money(db.card_balance);
    const sdBal = money(row.balance);
    if (Math.abs(dbBal - sdBal) <= 0.02) balOk += 1;
    else {
      balMismatch += 1;
      if (mismatches.length < 40) {
        mismatches.push({
          code: row.code,
          name: db.name,
          sd: sdBal,
          db: dbBal,
          delta: money(dbBal - sdBal)
        });
      }
    }
    if (!db.agent_id) noAgent += 1;
  }

  const dbOnly = [];
  const sdCodes = new Set(sd.rows.map((r) => r.code.toLowerCase()));
  for (const [code, list] of byCode) {
    if (sdCodes.has(code)) continue;
    const bal = money(list[0].card_balance);
    if (Math.abs(bal) < 0.01) continue;
    if (dbOnly.length < 25) {
      dbOnly.push({ code, name: list[0].name, db: bal, agent_id: list[0].agent_id });
    }
  }

  const link = await client.query(
    `SELECT
       COUNT(*)::int AS clients,
       COUNT(*) FILTER (WHERE agent_id IS NULL)::int AS no_agent,
       COUNT(*) FILTER (WHERE is_active IS TRUE)::int AS active,
       COUNT(*) FILTER (WHERE COALESCE(cb.balance,0) <> 0)::int AS nonzero_card
     FROM clients c
     LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
     WHERE c.tenant_id=1 AND c.warehouse_id=$1 AND c.merged_into_client_id IS NULL`,
    [whId]
  );

  const orders = await client.query(
    `SELECT
       COUNT(*) FILTER (WHERE status IN ('assembly','ready','delivering','delivered')
         AND order_type='order')::int AS live_orders,
       COUNT(*) FILTER (WHERE status IN ('assembly','ready','delivering','delivered')
         AND order_type='order' AND expeditor_user_id IS NULL)::int AS live_no_exp,
       COUNT(*) FILTER (WHERE status='delivered' AND order_type='order'
         AND created_at >= NOW() - INTERVAL '30 days')::int AS delivered_30d,
       COUNT(*) FILTER (WHERE status='delivered' AND order_type='order'
         AND created_at >= NOW() - INTERVAL '30 days'
         AND expeditor_user_id IS NULL)::int AS delivered_30d_no_exp
     FROM orders
     WHERE tenant_id=1 AND warehouse_id=$1`,
    [whId]
  );

  const expUsers = await client.query(
    `SELECT COUNT(*)::int AS n
     FROM users
     WHERE tenant_id=1 AND role='expeditor' AND is_active IS TRUE
       AND (
         branch ILIKE '%' || $1 || '%'
         OR ($1 = 'Qoqon' AND (
           branch ILIKE '%Qo''qon%' OR branch ILIKE '%Kokand%'
         ))
       )`,
    [b.branch]
  );

  return {
    branch: b.branch,
    warehouse: wh.rows[0],
    sd_file: sd.file,
    sd_mtime: sd.mtime,
    sd_clients: sd.rows.length,
    db_clients: Number(link.rows[0].clients),
    matched,
    bal_ok: balOk,
    bal_mismatch: balMismatch,
    sd_missing_in_db: sdMissingInDb,
    sd_clients_no_agent: noAgent,
    db_no_agent: Number(link.rows[0].no_agent),
    db_active: Number(link.rows[0].active),
    db_nonzero_card: Number(link.rows[0].nonzero_card),
    active_expeditors: Number(expUsers.rows[0].n),
    orders: orders.rows[0],
    sample_mismatches: mismatches,
    sample_sd_missing: missing,
    sample_db_only_nonzero: dbOnly
  };
}

async function main() {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const out = {
    at: new Date().toISOString(),
    database: DATABASE_URL.replace(/:[^:@/]+@/, ":***@"),
    pull_root: ROOT,
    branches: []
  };
  try {
    for (const b of BRANCHES) {
      out.branches.push(await auditBranch(pool, b));
    }
  } finally {
    await pool.end();
  }
  const reportDir = path.join(ROOT, "_audit");
  fs.mkdirSync(reportDir, { recursive: true });
  const file = path.join(
    reportDir,
    `branch-sd-clients-${new Date().toISOString().slice(0, 10)}.json`
  );
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  console.log(`\nWROTE ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
