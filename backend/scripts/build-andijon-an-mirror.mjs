/**
 * Andijon SalesDoc pull → an_ prefiksli 1:1 yig‘indi.
 *   node scripts/build-andijon-an-mirror.mjs [pullRoot] [outDir]
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import {
  PREFIX,
  loadBalances,
  loadClients,
  loadOrders,
  loadPayments,
  loadReturns,
  loadStaff,
  packByClient
} from "./lib/andijon-an-mirror-load.mjs";

const PULL =
  process.argv[2]?.trim() ||
  path.join("D:/SALEC — копия/tmp/salesdoc-snapshot/2026-12-07/andijon");
const OUT =
  process.argv[3]?.trim() ||
  path.join(path.dirname(PULL), "andijon-an-mirror");
const CUTOFF = "2026-12-01";
const DATABASE_URL =
  process.env.DATABASE_URL?.trim() ||
  "postgresql://postgres:0223@localhost:15432/savdo_aksit";
const WH = "001";

async function compareLocal(clients, orders, payments, balances) {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  try {
    const wh = await pool.query(
      `SELECT id FROM warehouses WHERE tenant_id=1 AND code=$1 LIMIT 1`,
      [WH]
    );
    if (!wh.rows[0]) return { error: "warehouse_001_missing" };
    const whId = wh.rows[0].id;
    const dbClients = await pool.query(
      `SELECT c.client_code, c.name, coalesce(cb.balance,0)::float8 AS bal
       FROM clients c
       LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
       WHERE c.tenant_id=1 AND c.warehouse_id=$1 AND c.merged_into_client_id IS NULL`,
      [whId]
    );
    const byCode = new Map(
      dbClients.rows.map((r) => [String(r.client_code || "").toLowerCase(), r])
    );
    const sdBal = new Map(balances.map((b) => [b.client_sd_id.toLowerCase(), b.balance]));

    let matched = 0;
    let balOk = 0;
    let balMismatch = 0;
    let missing = 0;
    const samples = [];
    for (const c of clients) {
      const db = byCode.get(c.sd_id.toLowerCase());
      if (!db) {
        missing += 1;
        continue;
      }
      matched += 1;
      if (!sdBal.has(c.sd_id.toLowerCase())) continue;
      const sd = sdBal.get(c.sd_id.toLowerCase());
      const delta = Math.round((Number(db.bal) - sd) * 100) / 100;
      if (Math.abs(delta) <= 0.02) balOk += 1;
      else {
        balMismatch += 1;
        if (samples.length < 30) {
          samples.push({
            client_id: c.id,
            sd_id: c.sd_id,
            name: c.name,
            sd_bal: sd,
            db_bal: Math.round(Number(db.bal) * 100) / 100,
            delta
          });
        }
      }
    }

    const orderNums = orders.map((o) => o.sd_id).filter(Boolean);
    let orderHit = 0;
    if (orderNums.length) {
      const r = await pool.query(
        `SELECT COUNT(*)::int AS n FROM orders
         WHERE tenant_id=1 AND warehouse_id=$1 AND number = ANY($2::text[])`,
        [whId, orderNums]
      );
      orderHit = r.rows[0].n;
    }

    return {
      database: DATABASE_URL.replace(/:[^:@/]+@/, ":***@"),
      warehouse: WH,
      clients_matched: matched,
      clients_missing_in_db: missing,
      bal_ok: balOk,
      bal_mismatch: balMismatch,
      sample_bal_mismatches: samples,
      sd_orders: orders.length,
      db_orders_with_same_number: orderHit,
      sd_payments: payments.length
    };
  } finally {
    await pool.end();
  }
}

async function main() {
  if (!fs.existsSync(path.join(PULL, "03-mijoz", "clients.json"))) {
    throw new Error(`Pull topilmadi: ${PULL}`);
  }
  fs.mkdirSync(OUT, { recursive: true });

  const clients = loadClients(PULL);
  const orders = loadOrders(PULL, CUTOFF);
  const payments = loadPayments(PULL, CUTOFF);
  const returns = loadReturns(PULL, CUTOFF);
  const balances = loadBalances(PULL);
  const staff = loadStaff(PULL);
  const byClient = packByClient(clients, orders, payments, returns, balances);

  const counts = {
    clients: clients.length,
    orders: orders.length,
    order_lines: orders.reduce((n, o) => n + o.lines.length, 0),
    payments: payments.length,
    payments_positive: payments.filter((p) => p.sum > 0).length,
    payments_negative: payments.filter((p) => p.sum < 0).length,
    returns: returns.length,
    balances: balances.length,
    agents: staff.agents.length,
    expeditors: staff.expeditors.length
  };

  const compare = await compareLocal(clients, orders, payments, balances);
  const mirror = {
    at: new Date().toISOString(),
    pull: PULL,
    cutoff: CUTOFF,
    id_prefix: PREFIX,
    dealer: { id: 1, name: "Andijon", warehouse: WH },
    counts,
    staff,
    clients,
    orders,
    payments,
    returns,
    balances,
    compare_local: compare
  };

  fs.writeFileSync(path.join(OUT, "mirror-full.json"), JSON.stringify(mirror));
  fs.writeFileSync(
    path.join(OUT, "by-client.json"),
    JSON.stringify({ at: mirror.at, cutoff: CUTOFF, clients: byClient })
  );
  fs.writeFileSync(
    path.join(OUT, "SUMMARY.json"),
    JSON.stringify({ at: mirror.at, pull: PULL, cutoff: CUTOFF, id_prefix: PREFIX, counts, compare_local: compare }, null, 2)
  );
  fs.writeFileSync(
    path.join(OUT, "REPORT.md"),
    [
      `# Andijon an_ mirror`,
      ``,
      `- Cutoff: **${CUTOFF}**`,
      `- Prefiks: **${PREFIX}**`,
      `- Pull: \`${PULL}\``,
      ``,
      `| | n |`,
      `|---|---:|`,
      `| Mijoz | ${counts.clients} |`,
      `| Zakaz | ${counts.orders} |`,
      `| Oplata | ${counts.payments} |`,
      `| Vozvrat | ${counts.returns} |`,
      `| Balans | ${counts.balances} |`,
      ``,
      `## Lokal`,
      ``,
      "```json",
      JSON.stringify(compare, null, 2),
      "```"
    ].join("\n")
  );

  console.log(JSON.stringify(counts, null, 2));
  console.log(JSON.stringify(compare, null, 2));
  console.log(`WROTE ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
