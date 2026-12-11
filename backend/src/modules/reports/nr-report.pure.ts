/** Empty-domain shell for «НР отчёты» (SalesDoc menu slot; domain TBD). */
import { monthToDateYmd } from "../../lib/month-to-date";

export type NrReportFilters = {
  from: string;
  to: string;
  search?: string;
  page: number;
  limit: number;
};

export const NR_REPORT_HEADERS = [
  "Дата",
  "Клиент",
  "Агент",
  "Товар",
  "Код",
  "Кол-во",
  "Сумма",
  "Категория НР",
  "Комментарий"
] as const;

export function parseNrReportQuery(q: Record<string, string | undefined>): NrReportFilters {
  const page = Math.max(1, Number.parseInt(q.page ?? "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(q.limit ?? "50", 10) || 50));
  const { from: defaultFrom, to: defaultTo } = monthToDateYmd();
  return {
    from: (q.from ?? "").trim() || defaultFrom,
    to: (q.to ?? "").trim() || defaultTo,
    search: q.search?.trim() || undefined,
    page,
    limit
  };
}

/** No NR fact table yet — empty working report with correct columns. */
export function emptyNrReport(f: NrReportFilters) {
  return {
    rows: [] as Array<Record<string, unknown>>,
    totals: { row_count: 0, qty_sum: 0, amount_sum: 0 },
    page: f.page,
    limit: f.limit,
    total: 0
  };
}
