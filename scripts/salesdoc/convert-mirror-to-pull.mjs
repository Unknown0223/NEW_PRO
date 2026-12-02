/**
 * SalesDoc supabase-mirror (zip) → salesdoc-pull papka.
 * Faqat agent + superviser (SVR); expeditor/users staff.json ga kiritilmaydi.
 *
 * node scripts/salesdoc/convert-mirror-to-pull.mjs <mirror-data-dir> <out-root>
 * Misol:
 *   node scripts/salesdoc/convert-mirror-to-pull.mjs ^
 *     "$env:TEMP/workspace-.../salesdoc_supabase/data" D:/salesdoc-pull-zip
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEALERS = [
  { dir: "1_Andijon", out: "andijon", name: "Andijon", id: "1", prefix: "f1" },
  { dir: "2_Namangan", out: "namangan", name: "Namangan", id: "2", prefix: "f2" },
  { dir: "5_Qoqon", out: "qoqon", name: "Qoqon", id: "5", prefix: "f5" }
];

const SALE_HEADER = [
  "prefix",
  "order_id",
  "date",
  "date_load",
  "date_deliver",
  "count",
  "summa",
  "product_id",
  "client_id",
  "agent_id",
  "price_type_id",
  "store_id",
  "status",
  "discount_ids",
  "discount_amount",
  "exp_id",
  "comment",
  "comment_2"
];

const CASH_HEADER = [
  "client_trans_id",
  "client_id",
  "summa",
  "currency",
  "trade",
  "agent_id",
  "agent_name",
  "exp",
  "comment",
  "cashbox",
  "create_by",
  "date",
  "type",
  "balance",
  "order_id"
];

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function writeJson(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj), "utf8");
}

function readJsonl(p) {
  if (!fs.existsSync(p)) return [];
  return fs
    .readFileSync(p, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

function monthKey(raw) {
  const s = String(raw || "").trim();
  const iso = s.match(/^(\d{4}-\d{2})/);
  if (iso) return `${iso[1]}-01`;
  const dmy = s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-01`;
  return null;
}

function dayIso(raw) {
  const s = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return s.slice(0, 10);
}

function num(v) {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** @param {string} agentField e.g. "Usmonov Raxmatullo(Вт)" */
function agentNameOnly(agentField) {
  return String(agentField || "")
    .replace(/\([^)]*\)\s*$/, "")
    .replace(/[''`ʻʼ‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function buildStaffFromCatalog(catalog) {
  const agents = (catalog.agents || []).map((a) => ({
    id: String(a.id || "").replace(/^f\d+-/, ""),
    name: String(a.name || ""),
    code: String(a.custom_id || a.id || ""),
    phone: "",
    active: a.active === true || a.active === "Y" || a.active === "1",
    kind: "agent"
  }));
  const supervisors = (catalog.supervisers || catalog.supervisors || []).map((s) => ({
    id: String(s.id || "").replace(/^f\d+-/, ""),
    name: String(s.name || ""),
    code: String(s.custom_id || s.id || ""),
    agents: String(s.agents || "")
      .split(",")
      .map((x) => x.trim().replace(/^f\d+-/, ""))
      .filter(Boolean)
  }));
  return { agents, expeditors: [], supervisors, users: [], stores: [] };
}

export function buildProducts(catalog) {
  const products = (catalog.products || []).map((p) => ({
    id: String(p.id || ""),
    name: String(p.name || ""),
    code: String(p.custom_id || p.id || ""),
    category_id: String(p.category_id || ""),
    active: p.active !== false
  }));
  const categories = (catalog.productCategories || []).map((c) => ({
    text: String(c.name || c.text || ""),
    value: String(c.id || c.value || "")
  }));
  const buyPrices = (catalog.priceTypes || []).map((p) => ({
    text: String(p.name || ""),
    value: String(p.id || "")
  }));
  return { data: products, categories, buyPrices, purchasePrices: [] };
}

export function buildClientsRows(dealerName, clients, catalog) {
  const byName = new Map();
  for (const a of catalog.agents || []) {
    const key = String(a.name || "")
      .replace(/[''`ʻʼ‘’]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    if (key) byName.set(key, a);
  }
  const rows = [];
  for (const c of clients) {
    const id = String(c.clientId || c.id || "").trim();
    if (!id) continue;
    const ag = byName.get(agentNameOnly(c.agent));
    const agentCode = ag ? String(ag.custom_id || ag.id || "") : "";
    const agentName = ag ? String(ag.name || "") : String(c.agent || "").replace(/\([^)]*\)\s*$/, "").trim();
    const gps =
      c.lat && c.lon ? `${c.lat}, ${c.lon}` : c.gps ? String(c.gps) : "";
    const active =
      String(c.active || "").toUpperCase() === "Y" || c.active === true || c.active === 1
        ? "Активный"
        : "Неактивный";
    rows.push([
      dealerName,
      id,
      String(c.clientName || c.name || id).slice(0, 300),
      String(c.firmName || ""),
      String(c.tel || c.phone || ""),
      agentCode,
      agentName,
      String(c.day || ""),
      String(c.city || ""),
      String(c.city || ""),
      String(c.address || ""),
      String(c.orient || ""),
      String(c.clientCat || ""),
      active,
      "",
      "",
      "",
      String(c.code || c.code_2 || ""),
      "",
      "",
      gps,
      String(c.dataRegistered || ""),
      id
    ]);
  }
  return { rows };
}

export function buildSaleLinesByMonth(orders, sales, prefix) {
  const orderById = new Map(orders.map((o) => [String(o.id), o]));
  /** @type {Map<string, unknown[][]>} */
  const byMonth = new Map();
  for (const line of sales) {
    const order = orderById.get(String(line.order_id));
    if (!order) continue;
    const date = dayIso(order.date_delivered || order.date_load || order.date);
    const mk = monthKey(date);
    if (!mk) continue;
    if (!byMonth.has(mk)) byMonth.set(mk, [SALE_HEADER]);
    byMonth.get(mk).push([
      prefix,
      String(order.id),
      dayIso(order.date),
      dayIso(order.date_load || order.date),
      dayIso(order.date_delivered || order.date_load || order.date),
      String(line.count ?? "0"),
      String(line.summa ?? "0"),
      String(line.product_id || ""),
      String(order.client_id || ""),
      String(order.agent_id || ""),
      String(order.price_type_id || ""),
      String(order.warehouse_id || ""),
      String(order.status || ""),
      "",
      String(line.discount ?? "0"),
      String(order.expeditor_id || ""),
      String(line.comment || order.comment || ""),
      null
    ]);
  }
  return byMonth;
}

export function buildCashByMonth(payments, catalog) {
  const codeToId = new Map();
  for (const a of catalog.agents || []) {
    const code = String(a.custom_id || "").trim();
    if (code) codeToId.set(code, String(a.id).replace(/^f\d+-/, ""));
  }
  const rows = Array.isArray(payments?.rows) ? payments.rows : [];
  /** @type {Map<string, {value:string[]}[]>} */
  const byMonth = new Map();
  for (const r of rows) {
    const dateRaw = r.createdAt || r.date2 || r.date || "";
    const mk = monthKey(dateRaw) || monthKey(dayIso(dateRaw));
    if (!mk) continue;
    if (!byMonth.has(mk)) {
      byMonth.set(mk, [{ value: CASH_HEADER }]);
    }
    const agentCode = String(r.agentXMLID || "").trim();
    const agentId = codeToId.get(agentCode) || agentCode;
    byMonth.get(mk).push({
      value: [
        String(r.clientTransactionID || ""),
        String(r.clientID || ""),
        String(r.sumOrigin || num(r.sum)),
        String(r.currency || ""),
        String(r.trade || ""),
        agentId,
        String(r.agentFIO || ""),
        String(r.expeditor || ""),
        String(r.comment || ""),
        String(r.cashbox || ""),
        String(r.createBy || ""),
        dayIso(dateRaw),
        String(r.transType || "Приход"),
        String(r.balance || ""),
        ""
      ]
    });
  }
  return byMonth;
}

function convertOne(srcDir, outRoot, dealer, balancesRoot) {
  const catalog = readJson(path.join(srcDir, "catalog.json"));
  const clients = readJsonl(path.join(srcDir, "clients.jsonl"));
  const orders = readJsonl(path.join(srcDir, "orders__orders.jsonl"));
  const sales = readJsonl(path.join(srcDir, "orders__sales.jsonl"));
  const payments = fs.existsSync(path.join(srcDir, "payments.json"))
    ? readJson(path.join(srcDir, "payments.json"))
    : { rows: [] };

  const root = path.join(outRoot, dealer.out);
  writeJson(path.join(root, "02-tovar", "products.json"), buildProducts(catalog));
  writeJson(path.join(root, "03-mijoz", "clients.json"), buildClientsRows(dealer.name, clients, catalog));
  writeJson(path.join(root, "08-xodim", "staff.json"), buildStaffFromCatalog(catalog));
  writeJson(path.join(root, "07-bonus", "bonus.json"), { details: [] });
  writeJson(path.join(root, "01-hudud", "filials.json"), [
    { id: dealer.id, name: dealer.name }
  ]);

  const saleMonths = buildSaleLinesByMonth(orders, sales, dealer.prefix);
  for (const [mk, rows] of saleMonths) {
    writeJson(path.join(root, "05-buyurtma", `sale-lines-${mk}.json`), rows);
  }

  const cashMonths = buildCashByMonth(payments, catalog);
  for (const [mk, rows] of cashMonths) {
    writeJson(path.join(root, "06-pul", `cash-${mk}.json`), rows);
  }

  // Kartochka balanslari: eski pull dan (zipda alohida format)
  const balSrc = path.join(balancesRoot || "", dealer.out, "06-pul", "client-balances.json");
  if (balancesRoot && fs.existsSync(balSrc)) {
    fs.copyFileSync(balSrc, path.join(root, "06-pul", "client-balances.json"));
  } else {
    writeJson(path.join(root, "06-pul", "client-balances.json"), { clients: [] });
  }

  return {
    dealer: dealer.name,
    clients: clients.length,
    orders: orders.length,
    sales: sales.length,
    saleMonths: saleMonths.size,
    cashMonths: cashMonths.size,
    agents: (catalog.agents || []).length,
    supervisors: (catalog.supervisers || catalog.supervisors || []).length
  };
}

function main() {
  const srcRoot = process.argv[2];
  const outRoot = process.argv[3];
  const balancesRoot = process.argv[4] || "D:/salesdoc-pull";
  if (!srcRoot || !outRoot) {
    console.error("usage: node convert-mirror-to-pull.mjs <mirror-data> <out-root> [balances-root]");
    process.exit(1);
  }
  fs.mkdirSync(outRoot, { recursive: true });
  const summary = [];
  for (const d of DEALERS) {
    const src = path.join(srcRoot, d.dir);
    if (!fs.existsSync(src)) throw new Error(`yo'q: ${src}`);
    summary.push(convertOne(src, outRoot, d, balancesRoot));
  }
  console.log(JSON.stringify({ outRoot, summary }, null, 2));
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main();
