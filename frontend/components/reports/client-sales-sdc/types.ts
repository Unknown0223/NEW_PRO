import { formatNumberGrouped } from "@/lib/format-numbers";

export type Opt = { id: string; title: string };

export type Filters = {
  date_types: Array<{ id: string; label: string }>;
  statuses: Array<{ id: string; label: string }>;
  agents: Array<{ id: number; name: string; code: string }>;
  categories: Array<{ id: number; name: string }>;
  products: Array<{ id: number; name: string; sku: string }>;
  groups: Array<{ id: number; name: string }>;
  segments: Array<{ id: number; name: string }>;
  day_visit_options: Array<{ id: number; label: string }>;
  price_type_options?: Array<{ id: string; label: string }>;
  price_types: string[];
  client_categories: string[];
  territory_3: string[];
  supervisors?: Array<{ id: number; name: string; code: string }>;
};

export type ClientRow = {
  client_id: number;
  client_name: string;
  created_at: string;
  category: string;
  amount: string;
  qty: string;
  volume: string;
  agent_name: string;
  agent_code: string;
  territory: string;
  phone: string;
  is_active: boolean;
  supervisor_name: string;
  visit_days: string;
  last_purchase_at: string | null;
};

export type AgentRow = {
  agent_name: string;
  agent_code: string;
  akb: number;
  okb: number;
  akb_percent: number;
  qty: string;
  volume: string;
  amount: string;
};

export type CategorySummaryRow = { category: string; okb: number; akb: number; amount?: string };

export type Report = {
  clients: ClientRow[];
  agents_summary: AgentRow[];
  totals: { amount: string; quantity: string; volume: string };
  category_summary?: CategorySummaryRow[];
  page: number;
  limit: number;
  total: number;
};

export type SdcDraft = {
  date_type: string;
  from: string;
  to: string;
  statuses: string[];
  category_ids: string[];
  product_ids: string[];
  product_group_ids: string[];
  segment_ids: string[];
  day_visit_iso: string[];
  agent_ids: string[];
  supervisor_ids: string[];
  price_types: string[];
  client_categories: string[];
  territory_3_list: string[];
  client_activity: string;
  page: number;
  limit: number;
};

export function money(v: string | number) {
  return formatNumberGrouped(v, { maxFractionDigits: 0 });
}

export function pct(akb: number, okb: number) {
  if (!okb) return "0 %";
  const n = (akb / okb) * 100;
  return `${Number.isFinite(n) ? n.toLocaleString("ru-RU", { maximumFractionDigits: 1 }) : "0"} %`;
}

/** Territory tab: no fake OKB from client page slice — show «—» when OKB not from API. */
export function pctFromOkb(akb: number, okb: number | null | undefined): string {
  if (okb == null) return "—";
  return pct(akb, okb);
}

export type TerritoryAggRow = {
  territory: string;
  akb: number;
  okb: number | null;
  qty: number;
  volume: number;
  amount: number;
};

export function aggregateTerritoryRows(clients: ClientRow[]): TerritoryAggRow[] {
  const map = new Map<string, { clientIds: Set<number>; qty: number; volume: number; amount: number }>();
  for (const r of clients) {
    const key = r.territory || "—";
    const cur = map.get(key) ?? { clientIds: new Set<number>(), qty: 0, volume: 0, amount: 0 };
    cur.clientIds.add(r.client_id);
    cur.qty += Number.parseFloat(r.qty) || 0;
    cur.volume += Number.parseFloat(r.volume) || 0;
    cur.amount += Number.parseFloat(r.amount) || 0;
    map.set(key, cur);
  }
  return [...map.entries()].map(([territory, v]) => ({
    territory,
    akb: v.clientIds.size,
    okb: null,
    qty: v.qty,
    volume: v.volume,
    amount: v.amount
  }));
}

/** `YYYY-MM-DD` yoki ISO → `DD.MM.YYYY`; bo‘sh bo‘lsa «—». */
export function fmtDate(v: string | null | undefined): string {
  if (!v) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("ru-RU");
}

export function categoryCards(rows: CategorySummaryRow[]) {
  const buckets = new Map<string, { okb: number; akb: number; amount: number }>();
  for (const row of rows) {
    const key = (row.category || "").trim() || "—";
    const prev = buckets.get(key) ?? { okb: 0, akb: 0, amount: 0 };
    buckets.set(key, {
      okb: prev.okb + (Number(row.okb) || 0),
      akb: prev.akb + (Number(row.akb) || 0),
      amount: prev.amount + (Number.parseFloat(row.amount ?? "0") || 0)
    });
  }
  const items = [...buckets.entries()]
    .filter(([, b]) => b.okb > 0 || b.akb > 0)
    .sort((a, b) => b[1].okb - a[1].okb || a[0].localeCompare(b[0], "ru"));
  const total = items.reduce((acc, [, b]) => ({ okb: acc.okb + b.okb, akb: acc.akb + b.akb, amount: acc.amount + b.amount }), { okb: 0, akb: 0, amount: 0 });
  return [{ name: "Общая", ...total }, ...items.map(([name, b]) => ({ name, ...b }))];
}
