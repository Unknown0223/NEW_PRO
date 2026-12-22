/** История изменений клиентов (привязки) — API */

import { api } from "@/lib/api";

export type HistorySlot = {
  slot: number;
  agent_id: number | null;
  expeditor_user_id: number | null;
  visit_weekdays: number[];
  work_slot_id: number | null;
};

export type HistorySource = "card" | "group_processing" | "import" | "restore" | "other";

export type HistoryItem = {
  id: number;
  client_id: number;
  client_name: string | null;
  batch_id: string;
  source: HistorySource;
  actor_user_id: number | null;
  actor_name: string | null;
  before: HistorySlot[] | null;
  after: HistorySlot[];
  removed_agent_ids: number[];
  added_agent_ids: number[];
  approximate: boolean;
  restore_of_id: number | null;
  has_later: boolean;
  created_at: string;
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
  items: HistoryItem[];
  total: number;
  summary: HistorySummary;
  staff_names: Record<string, string>;
  facets: { actors: HistoryFacet[]; agents: HistoryFacet[] };
};

export type HistoryFilters = {
  from: string;
  to: string;
  actor_user_id?: string;
  agent_id?: string;
  change?: "removed" | "added" | "any";
  source?: HistorySource | "";
  batch_id?: string;
  q?: string;
  page: number;
};

export type RestoreStatus =
  "ok" | "changed_since" | "approximate" | "noop" | "out_of_scope" | "error";

export type RestoreResponse = {
  items: Array<{
    client_id: number;
    client_name: string | null;
    status: RestoreStatus;
    message: string;
  }>;
  restored: number;
  skipped: number;
};

export const HISTORY_PAGE_SIZE = 50;

export const SOURCE_LABELS: Record<HistorySource, string> = {
  card: "Карточка клиента",
  group_processing: "Групповая обработка",
  import: "Импорт",
  restore: "Восстановление",
  other: "Другое"
};

export async function fetchAssignmentHistory(
  tenantSlug: string,
  f: HistoryFilters
): Promise<HistoryListResponse> {
  const params: Record<string, string | number> = {
    from: f.from,
    to: f.to,
    page: f.page,
    limit: HISTORY_PAGE_SIZE
  };
  if (f.actor_user_id) params.actor_user_id = f.actor_user_id;
  if (f.agent_id) params.agent_id = f.agent_id;
  if (f.change && f.change !== "any") params.change = f.change;
  if (f.source) params.source = f.source;
  if (f.batch_id) params.batch_id = f.batch_id;
  if (f.q?.trim()) params.q = f.q.trim();
  const { data } = await api.get<HistoryListResponse>(
    `/api/${tenantSlug}/clients/assignment-history`,
    { params }
  );
  return data;
}

export type RestoreTarget = { history_ids: number[] } | { batch_id: string };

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
