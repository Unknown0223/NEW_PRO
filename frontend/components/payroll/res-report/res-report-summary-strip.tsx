"use client";

import {
  fmtResInt,
  fmtResMoney,
  fmtResPct,
  type FilteredResView,
  type ResReportView
} from "@/lib/payroll/res-report-types";
import { cn } from "@/lib/utils";

function SummaryTile({
  label,
  value,
  sub,
  accent
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "navy" | "purple" | "emerald" | "amber";
}) {
  const bar =
    accent === "purple"
      ? "bg-[#7030A0]"
      : accent === "emerald"
        ? "bg-emerald-600"
        : accent === "amber"
          ? "bg-amber-500"
          : "bg-[#1F3864]";
  return (
    <div className="relative overflow-hidden rounded-lg border border-[var(--pr-border)] bg-card px-3 py-2 shadow-xs">
      <span className={cn("absolute inset-y-0 left-0 w-[3px]", bar)} aria-hidden="true" />
      <div className="pl-1 text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 pl-1 text-[15px] font-bold leading-tight text-foreground tabular-nums">{value}</div>
      {sub ? <div className="mt-0.5 pl-1 text-[10.5px] text-muted-foreground tabular-nums">{sub}</div> : null}
    </div>
  );
}

/** 7 ta ixcham KPI karta — CRM ichidagi va Telegramdan ochiladigan РЕС sahifalari uchun umumiy. */
export function ResReportSummaryStrip({
  view,
  filtered
}: {
  view: ResReportView;
  filtered: FilteredResView;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
      <SummaryTile
        label={filtered.isFiltered ? "План (фильтр)" : "План (Республика)"}
        value={fmtResMoney(filtered.grand.total.plan, false)}
        sub={`Раб. дней: ${view.elapsedWorkDays} / ${view.planWorkDays}`}
      />
      <SummaryTile
        label="Факт (заказ − возвр.)"
        value={fmtResMoney(filtered.grand.total.fact, false)}
        sub={`Выполнение: ${fmtResPct(filtered.grand.total.pct)}`}
        accent="emerald"
      />
      <SummaryTile
        label="OKB / AKB"
        value={`${fmtResInt(filtered.grand.okb)} / ${fmtResInt(filtered.grand.akb)}`}
        sub={`Вакансий: ${view.summary.vacantCount} из ${view.summary.agentCount}`}
      />
      <SummaryTile
        label="Зарплата (ТП + СВР)"
        value={fmtResMoney(filtered.grand.payroll, false)}
        sub={`Доставка: ${fmtResMoney(filtered.grand.delivery, false)}`}
        accent="purple"
      />
      <SummaryTile
        label="Кирим (программа)"
        value={fmtResMoney(filtered.grand.kirim, false)}
        sub={`За день (${view.reportDateYmd}): ${fmtResMoney(view.summary.dailyProgramCash, false)}`}
        accent="emerald"
      />
      <SummaryTile
        label="Расход / Кирим"
        value={fmtResPct(filtered.grand.rasxodPct)}
        sub={`Расход: ${fmtResMoney(filtered.grand.rasxod, false)}`}
        accent="amber"
      />
      <SummaryTile
        label={`За ${view.reportDateYmd}`}
        value={fmtResMoney(view.summary.dailySales, false)}
        sub={`Дебиторка: ${fmtResMoney(view.summary.totalDebt, false)}`}
      />
    </div>
  );
}
