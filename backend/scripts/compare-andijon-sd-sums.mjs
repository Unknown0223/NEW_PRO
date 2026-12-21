/**
 * Andijon SalesDoc pull ↔ lokal SA umumiy summa solishtirish (faqat o‘qish).
 *   node scripts/compare-andijon-sd-sums.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const PULL =
  process.env.SALESDOC_ANDIJON_ROOT?.trim() ||
  "d:/SALEC — копия/tmp/salesdoc-snapshot/2026-12-07/andijon";
const DATABASE_URL =
  process.env.DATABASE_URL?.trim() ||
  "postgresql://postgres:0223@localhost:15432/savdo_aksit";
const OUT =
  process.env.OUT?.trim() ||
  path.join(path.dirname(PULL), "ANDIJON-SUM-COMPARE.json");

function num(v) {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function money(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

const bal = JSON.parse(
  fs.readFileSync(path.join(PULL, "06-pul", "client-balances.json"), "utf8")
);
const sdClients = (bal.clients || []).filter(
  (c) => c?.id && Number.isFinite(Number(c.balance))
);
const sdBalSum = sdClients.reduce((s, c) => s + Number(c.balance), 0);
const sdNonZero = sdClients.filter((c) => Math.abs(Number(c.balance)) > 0.01).length;

const orders = new Map();
const buyDir = path.join(PULL, "05-buyurtma");
for (const f of fs.readdirSync(buyDir).filter((x) => x.startsWith("sale-lines-"))) {
  const rows = JSON.parse(fs.readFileSync(path.join(buyDir, f), "utf8"));
  if (!Array.isArray(rows) || rows.length < 2) continue;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!Array.isArray(r) || !r[1]) continue;
    const id = String(r[1]);
    orders.set(id, (orders.get(id) || 0) + num(r[6]));
  }
}
let sdPos = 0;
let sdNeg = 0;
let sdPosN = 0;
let sdNegN = 0;
for (const s of orders.values()) {
  if (Math.abs(s) < 0.01) continue;
  if (s > 0) {
    sdPos += s;
    sdPosN += 1;
  } else {
    sdNeg += s;
    sdNegN += 1;
  }
}

let cashPos = 0;
let cashNeg = 0;
let cashPosN = 0;
let cashNegN = 0;
const pulDir = path.join(PULL, "06-pul");
for (const f of fs
  .readdirSync(pulDir)
  .filter((x) => x.startsWith("cash-") && !x.startsWith("cash-clock-"))) {
  const rows = JSON.parse(fs.readFileSync(path.join(pulDir, f), "utf8"));
  if (!Array.isArray(rows) || rows.length < 2) continue;
  const header = (rows[0]?.value || []).map((h) => String(h).toLowerCase());
  const iSum = header.indexOf("summa") >= 0 ? header.indexOf("summa") : 3;
  for (let i = 1; i < rows.length; i++) {
    const v = rows[i]?.value;
    if (!v) continue;
    const sum = num(v[iSum]);
    if (sum > 0) {
      cashPos += sum;
      cashPosN += 1;
    } else if (sum < 0) {
      cashNeg += sum;
      cashNegN += 1;
    }
  }
}

const pool = new pg.Pool({ connectionString: DATABASE_URL });
const db = await pool.query(`
  WITH wh AS (SELECT id FROM warehouses WHERE tenant_id=1 AND code='001')
  SELECT
    (SELECT count(*)::int FROM clients c WHERE c.warehouse_id=(SELECT id FROM wh) AND c.merged_into_client_id IS NULL) AS clients,
    (SELECT count(*)::int FROM orders o WHERE o.warehouse_id=(SELECT id FROM wh) AND o.order_type='order' AND o.status='delivered') AS delivered_orders,
    (SELECT coalesce(sum(o.total_sum),0)::float8 FROM orders o WHERE o.warehouse_id=(SELECT id FROM wh) AND o.order_type='order' AND o.status='delivered') AS delivered_sum,
    (SELECT count(*)::int FROM orders o WHERE o.warehouse_id=(SELECT id FROM wh) AND o.order_type='return') AS return_orders,
    (SELECT coalesce(sum(o.total_sum),0)::float8 FROM orders o WHERE o.warehouse_id=(SELECT id FROM wh) AND o.order_type='return' AND o.status IN ('returned','delivered')) AS return_sum,
    (SELECT count(*)::int FROM client_payments p JOIN clients c ON c.id=p.client_id WHERE c.warehouse_id=(SELECT id FROM wh) AND p.deleted_at IS NULL AND p.entry_kind IN ('payment','refund') AND p.amount>0) AS pay_n,
    (SELECT coalesce(sum(p.amount),0)::float8 FROM client_payments p JOIN clients c ON c.id=p.client_id WHERE c.warehouse_id=(SELECT id FROM wh) AND p.deleted_at IS NULL AND p.entry_kind IN ('payment','refund') AND p.amount>0) AS pay_sum,
    (SELECT count(*)::int FROM clients c LEFT JOIN client_balances cb ON cb.client_id=c.id WHERE c.warehouse_id=(SELECT id FROM wh) AND c.merged_into_client_id IS NULL AND abs(coalesce(cb.balance,0))>0.01) AS nonzero_card,
    (SELECT coalesce(sum(cb.balance),0)::float8 FROM clients c LEFT JOIN client_balances cb ON cb.client_id=c.id WHERE c.warehouse_id=(SELECT id FROM wh) AND c.merged_into_client_id IS NULL) AS card_sum
`);

const rows = await pool.query(`
  SELECT lower(c.client_code) AS code, coalesce(cb.balance,0)::float8 AS bal
  FROM clients c
  JOIN warehouses w ON w.id=c.warehouse_id AND w.code='001'
  LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
  WHERE c.tenant_id=1 AND c.merged_into_client_id IS NULL
`);
const by = new Map(rows.rows.map((r) => [r.code, Number(r.bal)]));
let matched = 0;
let ok = 0;
let mis = 0;
let missing = 0;
let deltaSum = 0;
const worst = [];
for (const c of sdClients) {
  const code = String(c.id).toLowerCase();
  const sd = money(c.balance);
  if (!by.has(code)) {
    missing += 1;
    continue;
  }
  matched += 1;
  const dbBal = money(by.get(code));
  const d = money(dbBal - sd);
  if (Math.abs(d) <= 0.02) ok += 1;
  else {
    mis += 1;
    deltaSum += d;
    worst.push({ code, sd, db: dbBal, delta: d });
  }
}
worst.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

const out = {
  at: new Date().toISOString(),
  pull: PULL,
  sd: {
    balance_clients: sdClients.length,
    balance_sum: money(sdBalSum),
    balance_nonzero: sdNonZero,
    orders_pos_n: sdPosN,
    orders_pos_sum: money(sdPos),
    orders_neg_n: sdNegN,
    orders_neg_sum: money(sdNeg),
    cash_pos_n: cashPosN,
    cash_pos_sum: money(cashPos),
    cash_neg_n: cashNegN,
    cash_neg_sum: money(cashNeg)
  },
  local: {
    clients: db.rows[0].clients,
    delivered_orders: db.rows[0].delivered_orders,
    delivered_sum: money(db.rows[0].delivered_sum),
    return_orders: db.rows[0].return_orders,
    return_sum: money(db.rows[0].return_sum),
    pay_n: db.rows[0].pay_n,
    pay_sum: money(db.rows[0].pay_sum),
    nonzero_card: db.rows[0].nonzero_card,
    card_sum: money(db.rows[0].card_sum)
  },
  compare: {
    matched,
    bal_ok: ok,
    bal_mismatch: mis,
    sd_missing_in_db: missing,
    card_sum_delta: money(db.rows[0].card_sum - sdBalSum),
    mismatch_delta_sum: money(deltaSum),
    worst: worst.slice(0, 20)
  }
};

fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
console.log(`WROTE ${OUT}`);
await pool.end();
