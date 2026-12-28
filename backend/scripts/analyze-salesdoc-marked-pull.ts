/**
 * Belgilangan SalesDoc pull papkalarni tahlil qiladi (import oldidan).
 * npx tsx scripts/analyze-salesdoc-marked-pull.ts
 */
import fs from "node:fs";
import path from "node:path";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { salesDocMarkedOrderPrefix, sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const BRANCHES = [
  { root: "E:/salesdoc-pull/andijon", branch: "Andijon", dealerId: "1" },
  { root: "E:/salesdoc-pull/namangan", branch: "Namangan", dealerId: "2" },
  { root: "E:/salesdoc-pull/qoqon", branch: "Qoqon", dealerId: "5" }
] as const;

function dirFiles(root: string, rel: string, prefix: string) {
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) return { files: 0, empty: 0 };
  const names = fs.readdirSync(dir).filter((f) => f.startsWith(prefix));
  let empty = 0;
  for (const f of names) {
    try {
      const rows = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as unknown;
      if (!Array.isArray(rows) || rows.length < 2) empty += 1;
    } catch {
      empty += 1;
    }
  }
  return { files: names.length, empty };
}

function analyzeOne(root: string, branch: string, dealerId: string) {
  const prefix = salesDocMarkedOrderPrefix(dealerId);
  if (prefix) process.env.SALESDOC_ORDER_PREFIX = prefix;
  else delete process.env.SALESDOC_ORDER_PREFIX;

  const data = loadSalesDoc(root, branch);
  const orders = new Map<string, { clientId: string; sum: number; lines: number }>();
  for (const line of data.lines) {
    if (!line.orderId || !line.date) continue;
    const o = orders.get(line.orderId) ?? { clientId: line.clientId, sum: 0, lines: 0 };
    o.sum += line.sum;
    o.lines += 1;
    orders.set(line.orderId, o);
  }
  const clientIds = new Set(data.clients.map((c) => c.id));
  let insertable = 0;
  let skipNoClient = 0;
  let skipZero = 0;
  for (const o of orders.values()) {
    if (o.sum === 0) {
      skipZero += 1;
      continue;
    }
    if (!clientIds.has(o.clientId)) {
      skipNoClient += 1;
      continue;
    }
    insertable += 1;
  }

  const cashPositive = data.cash.filter((c) => c.sum > 0 && clientIds.has(c.clientId));
  const returnsDealer = data.returns.filter((r) => r.dealerId === dealerId);
  const bonusesDealer = data.bonuses.filter((b) => b.dealerIds.includes(dealerId));
  const sampleNumbers = [...orders.keys()].slice(0, 3).map((id) => sdOrderNumber(id));

  return {
    branch,
    dealerId,
    orderPrefix: prefix || "(none)",
    sampleOrderNumbers: sampleNumbers,
    folders: {
      saleLines: dirFiles(root, "05-buyurtma", "sale-lines-"),
      returns: dirFiles(root, "05-buyurtma", "returns-"),
      cash: dirFiles(root, "06-pul", "cash-").files,
      products: fs.existsSync(path.join(root, "02-tovar", "products.json")),
      staff: fs.existsSync(path.join(root, "08-xodim", "staff.json")),
      bonus: fs.existsSync(path.join(root, "07-bonus", "bonus.json"))
    },
    pull: {
      clients: data.clients.length,
      uniqueClientCodes: new Set(data.clients.map((c) => c.id.slice(0, 32)).filter(Boolean)).size,
      products: data.products.length,
      lines: data.lines.length,
      uniqueOrders: orders.size,
      insertableOrders: insertable,
      skipNoClient,
      skipZeroSum: skipZero,
      cashRows: data.cash.length,
      cashInsertable: cashPositive.length,
      returnsAll: data.returns.length,
      returnsDealer: returnsDealer.length,
      bonusesDealer: bonusesDealer.length,
      agents: data.staff.agents.length,
      expeditors: data.staff.expeditors.length,
      supervisors: data.staff.supervisors.length,
      users: data.staff.users.length,
      skippedEmptyMonths: data.skippedEmptyMonths
    }
  };
}

const report = BRANCHES.map((b) => analyzeOne(b.root, b.branch, b.dealerId));
console.log(JSON.stringify({ analyzedAt: new Date().toISOString(), branches: report }, null, 2));
