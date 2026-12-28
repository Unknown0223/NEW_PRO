/** Empty-domain shell for SalesDoc `/report/feedbackReport` (бот акт сверки). */
import { monthToDateYmd } from "../../lib/month-to-date";

export type FeedbackReportFilters = {
  from: string;
  to: string;
  search?: string;
  page: number;
  limit: number;
};

export const FEEDBACK_REPORT_HEADERS = [
  "Дата",
  "Клиент",
  "Агент",
  "Период акта с",
  "Период акта по",
  "Оценка",
  "Комментарий",
  "Канал"
] as const;

export function parseFeedbackReportQuery(q: Record<string, string | undefined>): FeedbackReportFilters {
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

/** No feedback store yet — honest empty page with stable columns. */
export function emptyFeedbackReport(f: FeedbackReportFilters) {
  return {
    rows: [] as Array<Record<string, unknown>>,
    totals: { response_count: 0 },
    page: f.page,
    limit: f.limit,
    total: 0
  };
}
