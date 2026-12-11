import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "D:/salesdoc-pull";
const OUT =
  process.argv[2] || path.join(ROOT, "_audit", "prod-sd-audit.sql");

const BRANCHES = [
  { dir: "andijon", wh: "001", branch: "Andijon" },
  { dir: "namangan", wh: "f2-WH", branch: "Namangan" },
  { dir: "qoqon", wh: "f5-WH", branch: "Qoqon" }
];

function esc(s) {
  return String(s).replace(/'/g, "''").slice(0, 32);
}

const parts = ["BEGIN;"];
parts.push("CREATE TEMP TABLE sd_bal(branch text, wh text, code text, bal numeric);");

for (const b of BRANCHES) {
  const file = path.join(ROOT, b.dir, "06-pul", "client-balances.json");
  if (!fs.existsSync(file)) {
    parts.push(`-- SKIP ${b.branch}: missing ${file.replace(/\\/g, "/")}`);
    continue;
  }
  const rows = (JSON.parse(fs.readFileSync(file, "utf8")).clients || []).filter(
    (c) => c?.id && Number.isFinite(Number(c.balance))
  );
  parts.push(`-- ${b.branch} n=${rows.length}`);
  for (let i = 0; i < rows.length; i += 300) {
    const slice = rows.slice(i, i + 300);
    const vals = slice
      .map((c) => {
        const bal = (Math.round(Number(c.balance) * 100) / 100).toFixed(2);
        return `('${esc(b.branch)}','${esc(b.wh)}','${esc(c.id)}',${bal})`;
      })
      .join(",\n");
    parts.push(`INSERT INTO sd_bal(branch,wh,code,bal) VALUES\n${vals};`);
  }
}

parts.push(`
WITH wh AS (
  SELECT id, code, name FROM warehouses WHERE tenant_id=1 AND code IN ('001','f2-WH','f5-WH')
),
db AS (
  SELECT w.code AS wh, c.id, LEFT(c.client_code, 32) AS code, c.name, c.agent_id,
         COALESCE(cb.balance,0)::numeric AS bal
  FROM clients c
  JOIN wh w ON w.id=c.warehouse_id
  LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
  WHERE c.tenant_id=1 AND c.merged_into_client_id IS NULL
),
cmp AS (
  SELECT s.branch, s.wh, s.code, s.bal AS sd, d.bal AS db, d.agent_id, d.name,
         CASE WHEN d.id IS NULL THEN 'missing'
              WHEN abs(s.bal-d.bal)<=0.02 THEN 'ok'
              ELSE 'mismatch' END AS st
  FROM sd_bal s
  LEFT JOIN db d ON d.wh=s.wh AND lower(d.code)=lower(s.code)
)
SELECT branch,
  COUNT(*) AS sd_n,
  COUNT(*) FILTER (WHERE st='ok') AS bal_ok,
  COUNT(*) FILTER (WHERE st='mismatch') AS bal_mismatch,
  COUNT(*) FILTER (WHERE st='missing') AS sd_missing,
  COUNT(*) FILTER (WHERE st<>'missing' AND agent_id IS NULL) AS sd_no_agent
FROM cmp
GROUP BY branch
ORDER BY branch;
`);

parts.push(`
WITH wh AS (
  SELECT id, code FROM warehouses WHERE tenant_id=1 AND code IN ('001','f2-WH','f5-WH')
)
SELECT w.code AS wh,
  COUNT(*) FILTER (WHERE o.status IN ('assembly','ready','delivering','delivered') AND o.order_type='order') AS live_orders,
  COUNT(*) FILTER (WHERE o.status IN ('assembly','ready','delivering','delivered') AND o.order_type='order' AND o.expeditor_user_id IS NULL) AS live_no_exp,
  COUNT(*) FILTER (WHERE o.status='delivered' AND o.order_type='order' AND o.created_at >= NOW()-INTERVAL '30 days') AS del_30d,
  COUNT(*) FILTER (WHERE o.status='delivered' AND o.order_type='order' AND o.created_at >= NOW()-INTERVAL '30 days' AND o.expeditor_user_id IS NULL) AS del_30d_no_exp
FROM orders o
JOIN wh w ON w.id=o.warehouse_id
WHERE o.tenant_id=1
GROUP BY w.code
ORDER BY w.code;
`);

parts.push(`
SELECT COALESCE(branch,'(null)') AS branch, COUNT(*)::int AS active_expeditors
FROM users
WHERE tenant_id=1 AND role='expeditor' AND is_active IS TRUE
  AND (
    branch ILIKE '%Andijon%' OR branch ILIKE '%Namangan%'
    OR branch ILIKE '%Qoqon%' OR branch ILIKE '%Qo''qon%' OR branch ILIKE '%Kokand%'
  )
GROUP BY branch
ORDER BY branch;
`);

parts.push(`
WITH wh AS (
  SELECT id, code FROM warehouses WHERE tenant_id=1 AND code IN ('001','f2-WH','f5-WH')
)
SELECT w.code AS wh,
  COUNT(*)::int AS clients,
  COUNT(*) FILTER (WHERE c.agent_id IS NULL)::int AS no_agent,
  COUNT(*) FILTER (WHERE COALESCE(cb.balance,0)<>0)::int AS nonzero_card
FROM clients c
JOIN wh w ON w.id=c.warehouse_id
LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
WHERE c.tenant_id=1 AND c.merged_into_client_id IS NULL
GROUP BY w.code
ORDER BY w.code;
`);

parts.push(`
-- top mismatches (all branches)
WITH wh AS (
  SELECT id, code FROM warehouses WHERE tenant_id=1 AND code IN ('001','f2-WH','f5-WH')
),
db AS (
  SELECT w.code AS wh, LEFT(c.client_code, 32) AS code, c.name,
         COALESCE(cb.balance,0)::numeric AS bal
  FROM clients c
  JOIN wh w ON w.id=c.warehouse_id
  LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
  WHERE c.tenant_id=1 AND c.merged_into_client_id IS NULL
),
cmp AS (
  SELECT s.branch, s.code, d.name, s.bal AS sd, d.bal AS db, (d.bal-s.bal) AS delta
  FROM sd_bal s
  JOIN db d ON d.wh=s.wh AND lower(d.code)=lower(s.code)
  WHERE abs(s.bal-d.bal)>0.02
)
SELECT * FROM cmp
ORDER BY abs(delta) DESC
LIMIT 30;
`);

parts.push("ROLLBACK;");
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, parts.join("\n"));
console.log(`WROTE ${OUT} bytes=${fs.statSync(OUT).size}`);
