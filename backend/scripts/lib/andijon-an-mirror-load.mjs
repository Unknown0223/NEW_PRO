/** Andijon pull → an_ yozuvlar (faqat o‘qish). */
import fs from "node:fs";
import path from "node:path";

export const PREFIX = "an_";

export function num(v) {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function an(id) {
  const s = String(id ?? "").trim();
  if (!s) return "";
  if (s.startsWith(PREFIX)) return s;
  return `${PREFIX}${s}`.slice(0, 64);
}

export function files(dir, prefix) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.startsWith(prefix) && f.endsWith(".json"))
    .map((f) => path.join(dir, f))
    .sort();
}

export function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

export function dayOk(d, cutoff) {
  const s = String(d ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return s <= cutoff;
}

export function loadClients(root) {
  const raw = readJson(path.join(root, "03-mijoz", "clients.json"));
  const out = [];
  for (const row of raw.rows ?? []) {
    if (row[0] !== "Andijon") continue;
    const id = String(row[1] ?? "").trim();
    if (!id) continue;
    out.push({
      id: an(id),
      sd_id: id,
      name: String(row[2] ?? "").slice(0, 300),
      firm: String(row[3] ?? ""),
      phone: String(row[4] ?? ""),
      agent_code: String(row[5] ?? ""),
      agent_name: String(row[6] ?? ""),
      region: String(row[8] ?? ""),
      district: String(row[9] ?? ""),
      address: String(row[10] ?? ""),
      landmark: String(row[11] ?? ""),
      category: String(row[12] ?? ""),
      active: String(row[13] ?? ""),
      inn: String(row[17] ?? "").replace(/\s/g, ""),
      gps: String(row[20] ?? ""),
      created_at: String(row[21] ?? "")
    });
  }
  return out;
}

export function loadOrders(root, cutoff) {
  const byId = new Map();
  for (const file of files(path.join(root, "05-buyurtma"), "sale-lines-")) {
    const rows = readJson(file);
    if (!Array.isArray(rows) || rows.length < 2) continue;
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!Array.isArray(r) || !r[1]) continue;
      const orderDate = String(r[2] ?? "").slice(0, 10);
      const dateLoad = String(r[3] ?? "").slice(0, 10);
      const dateDeliver = String(r[4] ?? "").slice(0, 10);
      const ledger = dateDeliver || dateLoad || orderDate;
      if (!dayOk(ledger, cutoff) && !dayOk(orderDate, cutoff) && !dayOk(dateLoad, cutoff)) {
        continue;
      }
      const sdId = String(r[1]);
      let o = byId.get(sdId);
      if (!o) {
        o = {
          id: an(sdId),
          sd_id: sdId,
          date: orderDate,
          date_load: dateLoad,
          date_deliver: dateDeliver,
          client_id: an(r[8]),
          client_sd_id: String(r[8] ?? ""),
          agent_id: an(r[9]),
          agent_sd_id: String(r[9] ?? ""),
          price_type_id: String(r[10] ?? ""),
          store_id: an(r[11]),
          store_sd_id: String(r[11] ?? ""),
          expeditor_id: an(r[15]),
          expeditor_sd_id: String(r[15] ?? ""),
          comment: String(r[16] ?? "").slice(0, 2000),
          sum: 0,
          lines: []
        };
        byId.set(sdId, o);
      }
      const line = {
        product_id: an(r[7]),
        product_sd_id: String(r[7] ?? ""),
        qty: num(r[5]),
        sum: num(r[6])
      };
      o.sum += line.sum;
      o.lines.push(line);
      if (r[16] && !o.comment) o.comment = String(r[16]).slice(0, 2000);
      if (r[15]) {
        o.expeditor_sd_id = String(r[15]);
        o.expeditor_id = an(r[15]);
      }
      if (r[9]) {
        o.agent_sd_id = String(r[9]);
        o.agent_id = an(r[9]);
      }
    }
  }
  return [...byId.values()].sort((a, b) => a.sd_id.localeCompare(b.sd_id));
}

export function loadPayments(root, cutoff) {
  const clock = new Map();
  for (const file of files(path.join(root, "06-pul"), "cash-clock-")) {
    const rows = readJson(file);
    if (!Array.isArray(rows) || rows.length < 2 || !Array.isArray(rows[0])) continue;
    const header = rows[0].map(String);
    const iId = header.indexOf("doc_id");
    const iDate = header.indexOf("date");
    if (iId < 0 || iDate < 0) continue;
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!Array.isArray(row) || !row[iId]) continue;
      const d = String(row[iDate] ?? "").trim();
      if (/\d{2}:\d{2}/.test(d)) clock.set(String(row[iId]), d);
    }
  }
  const out = [];
  for (const file of files(path.join(root, "06-pul"), "cash-").filter(
    (f) => !path.basename(f).startsWith("cash-clock-")
  )) {
    const rows = readJson(file);
    if (!Array.isArray(rows) || rows.length < 2) continue;
    const header = (rows[0]?.value ?? []).map((h) => String(h).toLowerCase());
    const at = (name, fb) => {
      const i = header.indexOf(name);
      return i >= 0 ? i : fb;
    };
    const iId = at("client_trans_id", 1);
    const iClient = at("client_id", 2);
    const iSum = at("summa", 3);
    const iCurrency = at("currency", 4);
    const iAgent = at("agent_id", 6);
    const iBox = at("cashbox", 9);
    const iUser = at("create_by", 10);
    const iDate = at("date", 11);
    const iKind = at("type", 12);
    const iOrder = at("order_id", 14);
    const iComment =
      ["comment", "comment_2", "izoh", "prim"].map((n) => header.indexOf(n)).find((i) => i >= 0) ??
      -1;
    for (let i = 1; i < rows.length; i++) {
      const v = rows[i]?.value;
      if (!v || !v[iId]) continue;
      const date = clock.get(String(v[iId])) || String(v[iDate] ?? "").trim();
      if (!dayOk(date.slice(0, 10), cutoff)) continue;
      out.push({
        id: an(v[iId]),
        sd_id: String(v[iId]),
        client_id: an(v[iClient]),
        client_sd_id: String(v[iClient] ?? ""),
        sum: num(v[iSum]),
        currency: String(v[iCurrency] ?? ""),
        agent_id: an(v[iAgent]),
        agent_sd_id: String(v[iAgent] ?? ""),
        cashbox: String(v[iBox] ?? ""),
        user_id: an(v[iUser]),
        user_sd_id: String(v[iUser] ?? ""),
        date,
        kind: String(v[iKind] ?? "Приход"),
        order_id: an(v[iOrder]),
        order_sd_id: String(v[iOrder] ?? ""),
        comment: iComment >= 0 ? String(v[iComment] ?? "").trim().slice(0, 2000) : ""
      });
    }
  }
  return out;
}

export function loadReturns(root, cutoff) {
  const out = [];
  for (const file of files(path.join(root, "05-buyurtma"), "returns-")) {
    const month = path.basename(file).match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
    if (month && month > cutoff) continue;
    const rows = readJson(file);
    if (!Array.isArray(rows) || rows.length < 2) continue;
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!Array.isArray(r) || !r[0]) continue;
      const qty = num(r[9]);
      if (qty <= 0) continue;
      const dealerId = String(r[11] ?? "");
      if (dealerId && dealerId !== "1") continue;
      out.push({
        id: an(`ret_${r[0]}_${r[4]}_${i}`),
        order_id: an(r[0]),
        order_sd_id: String(r[0]),
        product_id: an(r[4]),
        product_sd_id: String(r[4] ?? ""),
        qty,
        sum: num(r[7]),
        dealer_id: dealerId || "1",
        dealer_name: String(r[12] ?? ""),
        status: String(r[1] ?? ""),
        client_name: String(r[2] ?? ""),
        agent_name: String(r[3] ?? ""),
        reject_name: String(r[6] ?? ""),
        month_file: month
      });
    }
  }
  return out;
}

export function loadBalances(root) {
  const file = path.join(root, "06-pul", "client-balances.json");
  if (!fs.existsSync(file)) return [];
  const raw = readJson(file);
  return (raw.clients || [])
    .filter((c) => c?.id && Number.isFinite(Number(c.balance)))
    .map((c) => ({
      client_id: an(c.id),
      client_sd_id: String(c.id),
      balance: Math.round(Number(c.balance) * 100) / 100
    }));
}

export function loadStaff(root) {
  const file = path.join(root, "08-xodim", "staff.json");
  if (!fs.existsSync(file)) return { agents: [], expeditors: [], users: [], stores: [] };
  const raw = readJson(file);
  const mapPeople = (rows, kind) =>
    (rows || []).map((a) => ({
      id: an(a.id),
      sd_id: String(a.id ?? ""),
      name: String(a.name ?? ""),
      code: String(a.code ?? ""),
      kind
    }));
  return {
    agents: mapPeople(raw.agents, "agent"),
    expeditors: mapPeople(raw.expeditors, "expeditor"),
    users: mapPeople(raw.users, "user"),
    stores: mapPeople(raw.stores, "store")
  };
}

export function packByClient(clients, orders, payments, returns, balances) {
  const byClient = new Map();
  for (const c of clients) {
    byClient.set(c.sd_id, {
      client: c,
      orders: [],
      payments: [],
      returns: [],
      balance: null
    });
  }
  const ensure = (sdId) => {
    if (!sdId) return null;
    if (!byClient.has(sdId)) {
      byClient.set(sdId, {
        client: { id: an(sdId), sd_id: sdId, name: sdId, stub: true },
        orders: [],
        payments: [],
        returns: [],
        balance: null
      });
    }
    return byClient.get(sdId);
  };
  for (const o of orders) {
    const b = ensure(o.client_sd_id);
    if (b) b.orders.push(o);
  }
  for (const p of payments) {
    const b = ensure(p.client_sd_id);
    if (b) b.payments.push(p);
  }
  for (const r of returns) {
    const ord = orders.find((o) => o.sd_id === r.order_sd_id);
    const b = ensure(ord?.client_sd_id);
    if (b) b.returns.push(r);
  }
  for (const bal of balances) {
    const b = ensure(bal.client_sd_id);
    if (b) b.balance = bal.balance;
  }
  return [...byClient.values()];
}
