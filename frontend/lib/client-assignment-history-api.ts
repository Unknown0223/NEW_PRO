/** История изменений клиентов — типы и API (по разделам, с откатом к точке). */

import { api } from "@/lib/api";

export const HISTORY_PAGE_SIZE = 50;

export const HISTORY_SECTIONS = [
  "team",
  "territory",
  "category",
  "tip_format",
  "channel",
  "sklad_kassa",
  "dolg",
  "kategoriya_tovara",
  "kredit_limit",
  "tip_tseny",
  "active",
  "tags"
] as const;

export type HistorySection = (typeof HISTORY_SECTIONS)[number];

export const SECTION_LABELS: Record<HistorySection, string> = {
  team: "Команда",
  territory: "Территория",
  category: "Категория",
  tip_format: "Тип и формат",
  channel: "Канал продаж",
  sklad_kassa: "Склад и касса",
  dolg: "Долг и продажа в долг",
  kategoriya_tovara: "Категория товара",
  kredit_limit: "Кредитный лимит",
  tip_tseny: "Тип цены",
  active: "Активность",
  tags: "Теги"
};

export type HistorySource = "card" | "group_processing" | "import" | "restore" | "other";

export const SOURCE_LABELS: Record<HistorySource, string> = {
  card: "Карточка клиента",
  group_processing: "Групповая обработка",
  import: "Импорт",
  restore: "Восстановление",
  other: "Другое"
};

/** Bitta mijozning bitta bo'lim bo'yicha o'zgarishi (tarix qatori). */
export type HistoryRow = {
  id: number;
  client_id: number;
  client_name: string | null;
  batch_id: string;
  section: HistorySection;
  source: HistorySource;
  actor_user_id: number | null;
  actor_name: string | null;
  before: unknown | null;
  after: unknown;
  removed_agent_ids: number[];
  added_agent_ids: number[];
  approximate: boolean;
  restore_of_id: number | null;
  created_at: string;
  /** Shu mijoz + bo'lim bo'yicha keyingi o'zgarishlar soni. */
  later_count: number;
  restorable: boolean;
};

/** Ro'yxat birligi: bitta saqlash yoki ommaviy paket. */
export type HistoryUnit = {
  batch_id: string;
  source: HistorySource;
  actor_user_id: number | null;
  actor_name: string | null;
  created_at: string;
  client_count: number;
  client_id: number | null;
  client_name: string | null;
  sections: HistorySection[];
  rows: number;
  restorable_rows: number;
  approximate: boolean;
  agents_removed: number;
};

/** Mijoz qatoridagi bitta saqlash (vaqt chipi). */
export type HistoryEvent = {
  batch_id: string;
  created_at: string;
  source: HistorySource;
  actor_user_id: number | null;
  sections: HistorySection[];
  rows: number;
  restorable_rows: number;
  /** Shu saqlashda nechta mijoz o'zgargan (ommaviy paket > 1). */
  client_count: number;
};

/** «По клиентам» rejimi: bitta mijoz — bitta qator. */
export type HistoryClientItem = {
  client_id: number;
  client_name: string | null;
  last_at: string;
  sections: HistorySection[];
  rows: number;
  restorable_rows: number;
  /** Eng yangisidan boshlab, cheklangan soni. */
  events: HistoryEvent[];
  more_events: number;
};

export type HistorySummary = {
  changes: number;
  clients: number;
  actors: number;
  batches: number;
  agents_removed: number;
  restorable: number;
};

export type HistoryFacet = { id: number; name: string };

export type HistoryListResponse = {
  mode: "clients" | "units" | "rows";
  total: number;
  clients: HistoryClientItem[];
  units: HistoryUnit[];
  rows: HistoryRow[];
  summary: HistorySummary;
  /** `user:ID`, `tag:ID`, `warehouse:ID`, `cash_desk:ID` → nom. */
  names: Record<string, string>;
  facets: { actors: HistoryFacet[]; agents: HistoryFacet[] };
};

export type HistoryFilters = {
  from: string;
  to: string;
  actor_user_id?: string;
  agent_id?: string;
  change?: "removed" | "added" | "any";
  section?: HistorySection | "";
  source?: HistorySource | "";
  client_id?: number;
  q?: string;
  /** `client` — bitta mijoz bitta qatorda (standart), `batch` — saqlashlar bo'yicha. */
  group?: "client" | "batch";
  page: number;
  limit?: number;
};

export type RestoreStatus =
  | "ok"
  | "restored"
  | "noop"
  | "changed_since"
  | "approximate"
  | "forbidden"
  | "out_of_scope"
  | "error";

export type RestoreUnit = {
  client_id: number;
  client_name: string | null;
  section: HistorySection;
  status: RestoreStatus;
  message: string;
  later_count: number;
  row_count: number;
  from: unknown;
  to: unknown;
};

export type RestoreResponse = {
  dry_run: boolean;
  batch_id: string | null;
  units: RestoreUnit[];
  summary: {
    total: number;
    ok: number;
    restored: number;
    skipped: number;
    by_status: Record<string, number>;
  };
};

/** Tiklash maqsadi: tanlangan yozuvlar (nuqta), saqlash paketlari yoki mijozlarning davrdagi o'zgarishlari. */
export type RestoreTarget = {
  history_ids?: number[];
  batch_ids?: string[];
  clients?: {
    ids: number[];
    from: string;
    to: string;
    section?: HistorySection;
    actor_user_id?: number;
    source?: HistorySource;
    agent_id?: number;
    change?: "removed" | "added" | "any";
  };
};

/** Mijozlar bo'yicha tiklash — ro'yxatdagi filtrlar bilan bir xil yozuvlar tanlanadi. */
export function clientsRestoreTarget(ids: number[], f: HistoryFilters): RestoreTarget {
  return {
    clients: {
      ids,
      from: f.from,
      to: f.to,
      ...(f.section ? { section: f.section } : {}),
      ...(f.actor_user_id ? { actor_user_id: Number(f.actor_user_id) } : {}),
      ...(f.source ? { source: f.source } : {}),
      ...(f.agent_id ? { agent_id: Number(f.agent_id) } : {}),
      ...(f.change && f.change !== "any" ? { change: f.change } : {})
    }
  };
}

export async function fetchAssignmentHistory(
  tenantSlug: string,
  f: HistoryFilters
): Promise<HistoryListResponse> {
  const params: Record<string, string | number> = {
    from: f.from,
    to: f.to,
    page: f.page,
    limit: f.limit ?? HISTORY_PAGE_SIZE
  };
  if (f.group === "batch") params.group = "batch";
  if (f.actor_user_id) params.actor_user_id = f.actor_user_id;
  if (f.agent_id) params.agent_id = f.agent_id;
  if (f.change && f.change !== "any") params.change = f.change;
  if (f.section) params.section = f.section;
  if (f.source) params.source = f.source;
  if (f.client_id) params.client_id = f.client_id;
  if (f.q?.trim()) params.q = f.q.trim();
  const { data } = await api.get<HistoryListResponse>(
    `/api/${tenantSlug}/clients/assignment-history`,
    { params }
  );
  return data;
}

export async function restoreAssignmentHistory(
  tenantSlug: string,
  target: RestoreTarget,
  dryRun: boolean
): Promise<RestoreResponse> {
  const path = dryRun ? "restore-preview" : "restore";
  const { data } = await api.post<RestoreResponse>(
    `/api/${tenantSlug}/clients/assignment-history/${path}`,
    target
  );
  return data;
}
