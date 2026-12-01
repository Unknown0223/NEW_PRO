"use client";

import {
  downloadSupervisorProCsv,
  formatSupervisorProMoney,
  formatSupervisorProNumber
} from "@/components/dashboard/supervisor/pro/supervisor-pro-format";
import { SupervisorProPanel } from "@/components/dashboard/supervisor/pro/supervisor-pro-shared";
import { api } from "@/lib/api";
import { STALE } from "@/lib/query-stale";
import { useQuery } from "@tanstack/react-query";
import "@/components/dashboard/supervisor/pro/supervisor-pro-theme.css";
import { CalendarDays, Download } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import "./dealers-daily-table.css";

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
  successful_visits_pct: number;
  recommended_plan: number;
  fact: number;
  index_pct: number;
};

export type DealersDailySnapshot = {
  date: string;
  rows: DealersDailyRow[];
  totals: Omit<DealersDailyRow, "branch_key" | "name">;
};

function indexTone(v: number): "good" | "warn" | "bad" | "neutral" {
  if (!(v > 0)) return "neutral";
  if (v > 75) return "good";
  if (v > 50) return "warn";
  return "bad";
}

function fmtPct(v: number): string {
  if (!Number.isFinite(v)) return "0%";
  return `${v.toFixed(2)}%`;
}

type Props = {
  tenantSlug: string;
  date: string;
  enabled?: boolean;
};

export function DealersDailyTable({ tenantSlug, date, enabled = true }: Props) {
  const q = useQuery({
    queryKey: ["dashboard-dealers-daily", tenantSlug, date],
    enabled: Boolean(tenantSlug) && enabled,
    staleTime: STALE.report,
    refetchOnWindowFocus: false,
    retry: (count, err) => {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403 || status === 404) return false;
      return count < 1;
    },
    queryFn: async () => {
      const { data } = await api.get(
        `/api/${tenantSlug}/dashboard/dealers-daily?date=${encodeURIComponent(date)}`
      );
      return data as DealersDailySnapshot;
    }
  });

  const denied =
    q.isError &&
    [403, 404].includes(
      Number((q.error as { response?: { status?: number } })?.response?.status ?? 0)
    );

  const rows = q.data?.rows ?? [];
  const totals = q.data?.totals;

  const exportCsv = () => {
    if (!rows.length) return;
    downloadSupervisorProCsv("salec-filialy-kunlik.csv", [
      [
        "Филиал",
        "Сумма",
        "Объём",
        "Количество",
        "Плановые посещения",
        "Посещенные",
        "АКБ",
        "Отказы",
        "Непосещенные",
        "Фотоотчеты",
        "Успешные посещения",
        "Рекомендуемый план",
        "Факт",
        "Индекс (%)"
      ],
      ...rows.map((r) => [
        r.name,
        Math.round(r.sum),
        Math.round(r.volume * 1000) / 1000,
        Math.round(r.quantity),
        r.planned_visits,
        r.visited,
        r.akb,
        r.refusals,
        r.not_visited,
        r.photo_reports,
        r.successful_visits_pct,
        r.recommended_plan,
        Math.round(r.fact),
        r.index_pct
      ]),
      totals
        ? [
            "Всего",
            Math.round(totals.sum),
            Math.round(totals.volume * 1000) / 1000,
            Math.round(totals.quantity),
            totals.planned_visits,
            totals.visited,
            totals.akb,
            totals.refusals,
            totals.not_visited,
            totals.photo_reports,
            totals.successful_visits_pct,
            totals.recommended_plan,
            Math.round(totals.fact),
            totals.index_pct
          ]
        : []
    ]);
  };

  const empty = useMemo(
    () => !q.isFetching && !q.isError && rows.length === 0,
    [q.isError, q.isFetching, rows.length]
  );

  if (denied) return null;

  return (
    <SupervisorProPanel className={`dealers-daily${q.isFetching ? " dealers-daily-loading" : ""}`}>
      <div className="panel-head dealers-daily-head">
        <div>
          <h2>Дневник филиалов</h2>
          <p>Продажи и визиты за выбранный день</p>
        </div>
        <div className="dealers-daily-actions">
          <Link href="/tabel/workdays" className="text-link dealers-daily-holidays">
            <CalendarDays size={13} /> Нерабочие дни
          </Link>
          <button
            type="button"
            className="icon-action"
            onClick={exportCsv}
            disabled={!rows.length}
            aria-label="Экспорт"
            title="Экспорт CSV"
          >
            <Download size={16} />
          </button>
        </div>
      </div>

      {q.isError ? (
        <p className="dealers-daily-msg dealers-daily-error">
          Не удалось загрузить таблицу филиалов.
        </p>
      ) : null}
      {empty ? (
        <p className="dealers-daily-msg">Нет данных по филиалам за выбранный день.</p>
      ) : null}

      <div className="dealers-daily-scroll">
        <table className="dealers-daily-table">
          <thead>
            <tr>
              <th>Филиал</th>
              <th>Сумма</th>
              <th>Объём</th>
              <th>Количество</th>
              <th>Плановые посещения</th>
              <th>Посещенные</th>
              <th>АКБ</th>
              <th>Отказы</th>
              <th>Непосещенные</th>
              <th>Фотоотчеты</th>
              <th>Успешные посещения</th>
              <th>Рекомендуемый план</th>
              <th>Факт</th>
              <th>Индекс (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.branch_key}>
                <td className="dealers-daily-name">{r.name}</td>
                <td>{formatSupervisorProMoney(r.sum)}</td>
                <td>{formatSupervisorProNumber(r.volume)}</td>
                <td>{formatSupervisorProNumber(r.quantity)}</td>
                <td>{formatSupervisorProNumber(r.planned_visits)}</td>
                <td>{formatSupervisorProNumber(r.visited)}</td>
                <td>{formatSupervisorProNumber(r.akb)}</td>
                <td>{formatSupervisorProNumber(r.refusals)}</td>
                <td>{formatSupervisorProNumber(r.not_visited)}</td>
                <td>{formatSupervisorProNumber(r.photo_reports)}</td>
                <td>{fmtPct(r.successful_visits_pct)}</td>
                <td>{formatSupervisorProMoney(r.recommended_plan)}</td>
                <td>{formatSupervisorProMoney(r.fact)}</td>
                <td>
                  <span className={`dealers-daily-index ${indexTone(r.index_pct)}`}>
                    {r.index_pct}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          {totals ? (
            <tfoot>
              <tr>
                <td className="dealers-daily-name">Всего</td>
                <td>{formatSupervisorProMoney(totals.sum)}</td>
                <td>{formatSupervisorProNumber(totals.volume)}</td>
                <td>{formatSupervisorProNumber(totals.quantity)}</td>
                <td>{formatSupervisorProNumber(totals.planned_visits)}</td>
                <td>{formatSupervisorProNumber(totals.visited)}</td>
                <td>{formatSupervisorProNumber(totals.akb)}</td>
                <td>{formatSupervisorProNumber(totals.refusals)}</td>
                <td>{formatSupervisorProNumber(totals.not_visited)}</td>
                <td>{formatSupervisorProNumber(totals.photo_reports)}</td>
                <td>{fmtPct(totals.successful_visits_pct)}</td>
                <td>{formatSupervisorProMoney(totals.recommended_plan)}</td>
                <td>{formatSupervisorProMoney(totals.fact)}</td>
                <td>
                  <span className={`dealers-daily-index ${indexTone(totals.index_pct)}`}>
                    {totals.index_pct}
                  </span>
                </td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </SupervisorProPanel>
  );
}
