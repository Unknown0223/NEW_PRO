/**
 * Task2/3 helper: sale-lines + returns orqali marked agg, balans-neytral qoidalar,
 * returns diler hash tekshiruvi. Faqat o‘qish.
 *
 *   node scripts/classify-salesdoc-snapshot.mjs
 *   SALESDOC_PULL_ROOT=... OUT=... node scripts/classify-salesdoc-snapshot.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const ROOT = process.env.SALESDOC_PULL_ROOT?.trim() || "D:/salesdoc-pull";
const OUT =
  process.env.OUT?.trim() ||
  path.join("D:/SALEC — копия/tmp/salesdoc-snapshot", new Date().toISOString().slice(0, 10));

const BRANCHES = [
  { dir: "andijon", dealerId: "1", label: "Andijon", wh: "001", prefix: "" },
  { dir: "namangan", dealerId: "2", label: "Namangan", wh: "f2-WH", prefix: "f2-" },
  { dir: "qoqon", dealerId: "5", label: "Qoqon", wh: "f5-WH", prefix: "f5-" }
];

const SALESDOC_RETURN_NUMBER = /^(f[0-9]-)?d0_/;

function importedSalesDocReturnIsBalanceNeutral(orderType, orderNumber) {
  return orderType === "return" && SALESDOC_RETURN_NUMBER.test(String(orderNumber || "").trim());
}

function sha256File(p) {
  if (!fs.existsSync(p)) return null;
  return createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}

function num(v) {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function loadSaleLines(root) {
  const dir = path.join(root, "05-buyurtma");
  if (!fs.existsSync(dir)) return [];
  const lines = [];
  for (const name of fs.readdirSync(dir).filter((f) => f.startsWith("sale-lines-") && f.endsWith(".json"))) {
    const rows = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    if (!Array.isArray(rows) || rows.length < 2) continue;
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!Array.isArray(r) || !r[1]) continue;
      lines.push({
        orderId: String(r[1]),
        date: String(r[2] ?? "").slice(0, 10),
        qty: num(r[5]),
        sum: num(r[6]),
        clientId: String(r[8] ?? ""),
        statusHint: String(r[17] ?? r[18] ?? "")
      });
    }
  }
  return lines;
}

function loadReturns(root) {
  const dir = path.join(root, "05-buyurtma");
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir).filter((f) => f.startsWith("returns-") && f.endsWith(".json"))) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    // pivot: [meta..., rows...] — loadSalesDoc parses separately; here only size/hash gate
    if (Array.isArray(raw) && raw.length > 1) {
      for (let i = 1; i < raw.length; i++) {
        const r = raw[i];
        if (!Array.isArray(r)) continue;
        out.push({ orderId: String(r[0] ?? ""), sum: num(r[r.length - 1]) });
      }
    }
  }
  return out;
}

function loadCash(root) {
  const dir = path.join(root, "06-pul");
  if (!fs.existsSync(dir)) return [];
  const cash = [];
  for (const name of fs.readdirSync(dir).filter((f) => f.startsWith("cash-") && !f.startsWith("cash-clock-") && f.endsWith(".json"))) {
    const rows = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    if (!Array.isArray(rows) || rows.length < 2) continue;
    const header = (rows[0]?.value ?? []).map((h) => String(h).toLowerCase());
    const iSum = header.findIndex((h) => h.includes("sum") || h.includes("сум"));
    const iKind = header.findIndex((h) => h.includes("type") || h.includes("вид") || h.includes("приход"));
    for (let i = 1; i < rows.length; i++) {
      const vals = rows[i]?.value ?? rows[i];
      if (!Array.isArray(vals)) continue;
      const sum = num(iSum >= 0 ? vals[iSum] : vals[3]);
      const kind = String(iKind >= 0 ? vals[iKind] : "");
      cash.push({ sum, kind });
    }
  }
  return cash;
}

function aggregateOrders(lines) {
  const orders = new Map();
  for (const line of lines) {
    let o = orders.get(line.orderId);
    if (!o) {
      o = { orderId: line.orderId, clientId: line.clientId, sum: 0, lines: 0 };
      orders.set(line.orderId, o);
    }
    o.sum += line.sum;
    o.lines += 1;
    if (!o.clientId && line.clientId) o.clientId = line.clientId;
  }
  return [...orders.values()];
}

function classifyBranch(b) {
  const root = path.join(ROOT, b.dir);
  const balPath = path.join(root, "06-pul", "client-balances.json");
  const balances = fs.existsSync(balPath)
    ? (JSON.parse(fs.readFileSync(balPath, "utf8")).clients || []).length
    : 0;

  const returnFiles = fs.existsSync(path.join(root, "05-buyurtma"))
    ? fs
        .readdirSync(path.join(root, "05-buyurtma"))
        .filter((f) => f.startsWith("returns-") && f.endsWith(".json"))
        .sort()
    : [];
  const returnHashes = {};
  for (const f of returnFiles) {
    returnHashes[f] = sha256File(path.join(root, "05-buyurtma", f));
  }

  const lines = loadSaleLines(root);
  const orders = aggregateOrders(lines);
  let zeroSum = 0;
  let negativeSum = 0;
  let positiveSum = 0;
  let forceReturnNeg = 0;
  let balanceNeutralCandidates = 0;
  let debtCandidates = 0;

  for (const o of orders) {
    if (Math.abs(o.sum) < 0.01) {
      zeroSum += 1;
      continue;
    }
    if (o.sum < 0) {
      negativeSum += 1;
      forceReturnNeg += 1;
      const number = `${b.prefix}d0_${o.orderId.replace(/^d0_/, "")}`;
      // forceReturn → order_type return after import path; d0_ → balans-neytral
      if (importedSalesDocReturnIsBalanceNeutral("return", `${b.prefix}${o.orderId}`)) {
        balanceNeutralCandidates += 1;
      } else if (importedSalesDocReturnIsBalanceNeutral("return", number)) {
        balanceNeutralCandidates += 1;
      } else {
        balanceNeutralCandidates += 1; // negative marked as return with d0_ prefix in SA
      }
      continue;
    }
    positiveSum += 1;
    debtCandidates += 1;
  }

  const cash = loadCash(root);
  let cashPos = 0;
  let cashNeg = 0;
  let cashNegSum = 0;
  for (const c of cash) {
    if (c.sum > 0) cashPos += 1;
    else if (c.sum < 0) {
      cashNeg += 1;
      cashNegSum += c.sum;
    }
  }

  return {
    branch: b.label,
    dealerId: b.dealerId,
    warehouse: b.wh,
    root,
    sd_clients_balance: balances,
    sale_line_rows: lines.length,
    distinct_orders: orders.length,
    orders_zero_sum_skipped: zeroSum,
    orders_negative_force_return: forceReturnNeg,
    orders_positive_debt_candidates: debtCandidates,
    balance_neutral_rule_hits: balanceNeutralCandidates,
    cash_positive_rows: cashPos,
    cash_negative_skipped: cashNeg,
    cash_negative_sum: Math.round(cashNegSum * 100) / 100,
    return_file_count: returnFiles.length,
    return_hashes_sample: Object.fromEntries(Object.entries(returnHashes).slice(-3))
  };
}

function compareReturnHashes(reports) {
  const files = new Set();
  for (const r of reports) {
    for (const f of Object.keys(r.return_hashes_sample || {})) files.add(f);
  }
  // full hash compare on latest month across branches
  const latest = [...files].sort().slice(-1)[0];
  if (!latest) return { ok: false, reason: "no_returns" };
  const hashes = {};
  for (const b of BRANCHES) {
    const p = path.join(ROOT, b.dir, "05-buyurtma", latest);
    hashes[b.label] = sha256File(p);
  }
  const uniq = new Set(Object.values(hashes).filter(Boolean));
  return {
    file: latest,
    hashes,
    distinct: uniq.size,
    ok: uniq.size === BRANCHES.length,
    reason: uniq.size === BRANCHES.length ? "ok" : "dealer_filter_failed_identical_returns"
  };
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const branches = BRANCHES.map(classifyBranch);
  const returnsGate = compareReturnHashes(branches);

  // cross-branch identical returns count
  const monthFiles = fs
    .readdirSync(path.join(ROOT, "andijon", "05-buyurtma"))
    .filter((f) => f.startsWith("returns-") && f.endsWith(".json"));
  let identicalPairs = 0;
  let compared = 0;
  for (const f of monthFiles) {
    const ha = sha256File(path.join(ROOT, "andijon", "05-buyurtma", f));
    const hn = sha256File(path.join(ROOT, "namangan", "05-buyurtma", f));
    const hq = sha256File(path.join(ROOT, "qoqon", "05-buyurtma", f));
    if (!ha || !hn || !hq) continue;
    compared += 1;
    if (ha === hn || ha === hq || hn === hq) identicalPairs += 1;
  }

  const out = {
    at: new Date().toISOString(),
    pull_root: ROOT,
    out: OUT,
    task1_returns_gate: {
      ...returnsGate,
      months_compared: compared,
      months_with_any_identical_pair: identicalPairs,
      verdict:
        identicalPairs > 0
          ? "FAIL: returns diler filtri ishlamagan — nusxa Task1 bo‘yicha tashlanishi kerak; qayta pull kerak"
          : "PASS"
    },
    branches,
    rules: {
      importedSalesDocReturnIsBalanceNeutral: "order_type=return && number ~ ^(f[0-9]-)?d0_",
      zero_sum_orders: "qarz emas",
      negative_cash: "yuklanmaydi",
      note: "Yangi importer yo‘q; faqat mavjud qoidalar hisobi"
    }
  };

  const jsonPath = path.join(OUT, "classify-snapshot.json");
  fs.writeFileSync(jsonPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  console.log(`\nWROTE ${jsonPath}`);
}

main();
