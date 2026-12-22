/**
 * «AI jurnali» filtrlari — sof yordamchilar (testlanadi).
 */

export type AiHistoryAction = "ask" | "preview" | "confirm" | "export" | "denied";

export type AiHistoryFilterState = {
  action: AiHistoryAction | "";
  q: string;
  from: string;
  to: string;
};

export const AI_HISTORY_ACTIONS: Array<{ id: AiHistoryAction; label: string }> = [
  { id: "ask", label: "Savol" },
  { id: "preview", label: "Tasdiqlash so‘raldi" },
  { id: "confirm", label: "Tasdiqlandi" },
  { id: "export", label: "Eksport" },
  { id: "denied", label: "Ruxsat yo‘q" }
];

export const EMPTY_FILTERS: AiHistoryFilterState = { action: "", q: "", from: "", to: "" };

/** Filtrlar → query string (`?action=…`). Bo‘sh qiymatlar tushmaydi. */
export function filtersToQuery(filters: AiHistoryFilterState, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  if (filters.action) params.set("action", filters.action);
  const q = filters.q.trim();
  if (q) params.set("q", q);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  for (const [key, value] of Object.entries(extra)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Faol filtrlar soni (badge uchun). */
export function countActiveFilters(filters: AiHistoryFilterState): number {
  let count = 0;
  if (filters.action) count += 1;
  if (filters.q.trim()) count += 1;
  if (filters.from) count += 1;
  if (filters.to) count += 1;
  return count;
}

/** UI uchun qisqa tavsif: «2 ta filtr: Savol, 01.12–21.12». */
export function filtersSummary(filters: AiHistoryFilterState): string {
  const parts: string[] = [];
  if (filters.action) {
    parts.push(AI_HISTORY_ACTIONS.find((a) => a.id === filters.action)?.label ?? filters.action);
  }
  if (filters.q.trim()) parts.push(`«${filters.q.trim()}»`);
  const from = filters.from ? filters.from.split("-").reverse().join(".") : "";
  const to = filters.to ? filters.to.split("-").reverse().join(".") : "";
  if (from || to) parts.push(`${from || "…"}–${to || "…"}`);
  if (!parts.length) return "Barcha yozuvlar";
  return `${parts.length} ta filtr: ${parts.join(", ")}`;
}

/** Anomaliya matni (admin panel banneri). */
export function anomalyText(anomaly: {
  kind: string;
  login: string;
  count: number;
  window: string;
}): string {
  if (anomaly.kind === "night") {
    return `${anomaly.login}: ish vaqtidan tashqari ${anomaly.count} ta so‘rov (${anomaly.window})`;
  }
  return `${anomaly.login}: bir soatda ${anomaly.count} ta so‘rov (${anomaly.window})`;
}

/** Sana+vaqt (Toshkent) qisqa ko‘rinishda. */
export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}
