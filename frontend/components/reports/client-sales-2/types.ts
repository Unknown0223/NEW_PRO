import { formatNumberGrouped } from "@/lib/format-numbers";
import type { ColumnDefItem } from "@/components/data-table/table-column-settings-dialog";
import type { CategorySummaryRow } from "../client-sales-sdc/types";

export type Cs2Tab = "clients" | "agents";

export type FilterOptions = {
  date_types: Array<{ id: string; label: string }>;
  statuses: Array<{ id: string; label: string }>;
  agents: Array<{ id: number; name: string; code: string }>;
  categories: Array<{ id: number; name: string }>;
  products: Array<{ id: number; name: string; sku: string }>;
  groups: Array<{ id: number; name: string }>;
  segments: Array<{ id: number; name: string }>;
  day_visit_options: Array<{ id: number; label: string }>;
  price_types: string[];
  price_type_options?: Array<{ id: string; label: string }>;
  order_types: string[];
  client_categories: string[];
  territory_1: string[];
  territory_2: string[];
  territory_3: string[];
  territory_tree?: Array<{ zone: string; region: string; city: string }>;
  regions_by_zone?: Record<string, string[]>;
  cities_by_zone_region?: Record<string, string[]>;
  brands?: Array<{ id: number; name: string }>;
  client_tags?: Array<{ id: number; name: string }>;
};

export type ClientRefs = {
  zones?: string[];
  regions?: string[];
  cities?: string[];
  region_options?: Array<{ value?: string; label?: string }>;
  city_options?: Array<{ value?: string; label?: string }>;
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
  address?: string;
  firm_name?: string;
};

export type AgentRow = {
  agent_id: number | null;
  agent_name: string;
  agent_code: string;
  akb: number;
  okb: number;
  akb_percent: number;
  qty: string;
  volume: string;
  amount: string;
};

export type ClientSales2Report = {
  clients: ClientRow[];
  agents_summary: AgentRow[];
  totals: { amount: string; quantity: string; volume: string };
  category_summary?: CategorySummaryRow[];
  page: number;
  limit: number;
  total: number;
};

export type Cs2Draft = {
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
  price_types: string[];
  order_type: string;
  consignment_mode: string;
  client_categories: string[];
  territory_1_list: string[];
  territory_2_list: string[];
  territory_3_list: string[];
  client_activity: string;
  search: string;
  sum_from: string;
  sum_to: string;
  brand_ids: string[];
  client_tag_ids: string[];
  page: number;
  limit: number;
};

export type ClientColId = "client_id" | "client_name" | "created_at" | "category" | "amount" | "qty" | "volume" | "agent" | "territory";
export type AgentColId = "agent" | "akb" | "okb" | "akb_percent" | "qty" | "volume" | "amount";

export const CLIENT_COLUMNS: ColumnDefItem[] = [
  { id: "client_id", label: "ID клиента" },
  { id: "client_name", label: "Названия" },
  { id: "created_at", label: "Дата создания" },
  { id: "category", label: "Категория" },
  { id: "amount", label: "Сумма" },
  { id: "qty", label: "Кол-во" },
  { id: "volume", label: "Объем" },
  { id: "agent", label: "Агент" },
  { id: "territory", label: "Территория" }
];

export const AGENT_COLUMNS: ColumnDefItem[] = [
  { id: "agent", label: "Агент" },
  { id: "akb", label: "АКБ" },
  { id: "okb", label: "ОКБ" },
  { id: "akb_percent", label: "% АКБ от ОКБ" },
  { id: "qty", label: "Кол-во" },
  { id: "volume", label: "Объем" },
  { id: "amount", label: "Сумма" }
];

export const EMPTY_SELECTION_HINT = "Сначала отметьте клиентов";

export function money(v: string | number) {
  return formatNumberGrouped(v, { maxFractionDigits: 0 });
}

export function formatDate(v: string) {
  return new Date(v).toLocaleDateString("ru-RU");
}

export function cmpValues(av: string | number | null | undefined, bv: string | number | null | undefined, dir: "asc" | "desc") {
  if (typeof av === "number" && typeof bv === "number") return dir === "asc" ? av - bv : bv - av;
  const c = String(av ?? "").localeCompare(String(bv ?? ""), "ru");
  return dir === "asc" ? c : -c;
}

export function clientSortValue(r: ClientRow, col: ClientColId): string | number {
  switch (col) {
    case "client_id": return r.client_id;
    case "client_name": return r.client_name;
    case "created_at": return new Date(r.created_at).getTime();
    case "category": return r.category;
    case "amount": return Number.parseFloat(r.amount);
    case "qty": return Number.parseFloat(r.qty);
    case "volume": return Number.parseFloat(r.volume);
    case "agent": return `${r.agent_name} ${r.agent_code}`;
    default: return r.territory;
  }
}

export function agentSortValue(r: AgentRow, col: AgentColId): string | number {
  switch (col) {
    case "agent": return `${r.agent_name} ${r.agent_code}`;
    case "akb": return r.akb;
    case "okb": return r.okb;
    case "akb_percent": return r.akb_percent;
    case "qty": return Number.parseFloat(r.qty);
    case "volume": return Number.parseFloat(r.volume);
    default: return Number.parseFloat(r.amount);
  }
}

export function reportParams(applied: Cs2Draft): URLSearchParams {
  const p = new URLSearchParams();
  Object.entries(applied).forEach(([k, v]) => {
    if (Array.isArray(v)) {
      if (v.length > 0) p.set(k, v.join(","));
      return;
    }
    if (v === "" || v === "all") return;
    p.set(k, String(v));
  });
  return p;
}
