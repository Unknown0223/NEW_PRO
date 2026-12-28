/** SalesDoc Country Sales `/dashboard/daily` — filial kunlik KPI. */

export type DealersDailyRow = {
  branch_key: string;
  name: string;
  sum: number;
  volume: number;
  quantity: number;
  planned_visits: number;
  visited: number;
  akb: number;
  refusals: number;
  not_visited: number;
  photo_reports: number;
  /** АКБ / план × 100 — SalesDoc «Успешные посещения». */
  successful_visits_pct: number;
  recommended_plan: number;
  fact: number;
  index_pct: number;
};

export type DealersDailyTotals = {
  sum: number;
  volume: number;
  quantity: number;
  planned_visits: number;
  visited: number;
  akb: number;
  refusals: number;
  not_visited: number;
  photo_reports: number;
  successful_visits_pct: number;
  recommended_plan: number;
  fact: number;
  index_pct: number;
};

export type DealersDailySnapshot = {
  date: string;
  rows: DealersDailyRow[];
  totals: DealersDailyTotals;
};
