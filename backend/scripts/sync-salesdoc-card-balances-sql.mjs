/** Local SD pull → SQL: warehouse card balances = SalesDoc card only. */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] || "D:/salesdoc-pull";
const OUT = process.argv[3] || path.join(ROOT, "_bal_sync.sql");

const BRANCHES = [
  { dir: "andijon", wh: "001" },
  { dir: "namangan", wh: "f2-WH" },
  { dir: "qoqon", wh: "f5-WH" }
];

function esc(s) {
  return String(s).replace(/'/g, "''").slice(0, 32);
}

const chunks = ["BEGIN;"];
for (const b of BRANCHES) {
  const file = path.join(ROOT, b.dir, "06-pul", "client-balances.json");
  if (!fs.existsSync(file)) throw new Error(`missing ${file}`);
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  const rows = (parsed.clients || []).filter(
    (c) => c?.id && Number.isFinite(Number(c.balance))
  );
  const codes = rows.map((c) => `'${esc(c.id)}'`).join(",");
  chunks.push(`-- ${b.dir} sd=${rows.length}`);
  // SD da yo‘q ombor mijozlari — balans 0 (filial SD bilan teng)
  chunks.push(`
UPDATE client_balances cb
SET balance = 0, updated_at = NOW()
FROM clients c
JOIN warehouses w ON w.id = c.warehouse_id
WHERE cb.client_id = c.id
  AND cb.tenant_id = 1
  AND c.tenant_id = 1
  AND w.code = '${b.wh}'
  AND c.client_code NOT IN (${codes});
`);
  for (let i = 0; i < rows.length; i += 400) {
    const slice = rows.slice(i, i + 400);
    const values = slice
      .map((c) => {
        const bal = (Math.round(Number(c.balance) * 100) / 100).toFixed(2);
        return `('${esc(c.id)}'::text, ${bal}::numeric)`;
      })
      .join(",\n");
    chunks.push(`
WITH wh AS (
  SELECT id FROM warehouses WHERE tenant_id=1 AND code='${b.wh}' LIMIT 1
),
src(code, bal) AS (VALUES
${values}
),
mapped AS (
  SELECT c.id AS client_id, src.bal
  FROM src
  JOIN clients c ON c.tenant_id=1 AND c.client_code=src.code AND c.warehouse_id=(SELECT id FROM wh)
    AND c.merged_into_client_id IS NULL
)
INSERT INTO client_balances (tenant_id, client_id, balance, updated_at)
SELECT 1, client_id, bal, NOW() FROM mapped
ON CONFLICT (tenant_id, client_id)
DO UPDATE SET balance = EXCLUDED.balance, updated_at = NOW();
`);
  }
}
chunks.push(`
SELECT w.code, round(sum(cb.balance)::numeric,0) bal, count(*) FILTER (WHERE cb.balance<>0) debt_n
FROM client_balances cb
JOIN clients c ON c.id=cb.client_id
JOIN warehouses w ON w.id=c.warehouse_id
WHERE c.tenant_id=1 AND w.code IN ('001','f2-WH','f5-WH')
GROUP BY 1 ORDER BY 1;
COMMIT;
`);
fs.writeFileSync(OUT, chunks.join("\n"), "utf8");
console.log("wrote", OUT);
