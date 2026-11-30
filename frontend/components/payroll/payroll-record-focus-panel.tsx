"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { money } from "@/lib/payroll/payroll-api";
import { buildArticleCalcSteps } from "@/lib/payroll/payroll-article-calc.logic";
import {
  buildKpiDetailCards,
  isKpiFocusLine,
  kpiCardVisibility,
  lineReasonText,
  type BonusLink,
  type KpiBucket,
  type KpiDetailCard
} from "@/lib/payroll/payroll-record-dialog.logic";
import type { Explain } from "@/lib/payroll/payroll-scheme-types";
import { ExplainView } from "@/components/payroll/schemes/scheme-preview";
import { cn } from "@/lib/utils";

type FocusLine = {
  item_id: number;
  item_name: string;
  amount: number;
  source: string;
  formula_snapshot: string | null;
  is_manual_override: boolean;
  note: string | null;
  explain?: Explain | null;
  corr_key?: string;
};

type Props = {
  line: FocusLine | null;
  kpiBoard?: boolean;
  lines: FocusLine[];
  bonusLinks: BonusLink[];
  kpiGroups: Array<{ id: number; name: string }>;
  tradeDirection?: string | null;
  /** To‘liq oklad (calc_snapshot.base.base_full). */
  baseSalary?: number | null;
  planDays?: number | null;
  workedDays?: number | null;
  itemParts?: Record<string, number> | null;
  kpi:
    | {
        fact_total?: KpiBucket;
        plan_total?: KpiBucket;
        fact_by_group?: Record<string, KpiBucket> | null;
        plan_by_group?: Record<string, KpiBucket> | null;
        returned_sum?: number;
      }
    | null
    | undefined;
  onShowAll: () => void;
};

function fmt(n: number): string {
  return money(n);
}

function metricText(plan: number | null, fact: number | null): string {
  if (plan != null && fact != null) return `${fmt(plan)} / ${fmt(fact)}`;
  if (plan != null) return fmt(plan);
  if (fact != null) return fmt(fact);
  return "—";
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12px] leading-5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 text-right tabular-nums text-foreground", valueClass)}>{value}</span>
    </div>
  );
}

/** Yig‘ilgan: guruh + hisoblangan KPI (SalesDoc «Открыть все» oldidan). */
function KpiCardCollapsed({ card }: { card: KpiDetailCard }) {
  return (
    <div className="flex min-w-[260px] max-w-[340px] shrink-0 items-center justify-between gap-4 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 dark:bg-muted/30">
      <div className="min-w-0">
        <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">Группа KPI</p>
        <p className="truncate text-[12.5px] font-semibold leading-snug text-foreground" title={card.groupName}>
          {card.groupName}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[13px] font-semibold tabular-nums text-emerald-500">{fmt(card.salary)} UZS</p>
        <p className="text-[10.5px] text-muted-foreground">Расчётные KPI</p>
      </div>
    </div>
  );
}

/** Kengaytirilgan: bitta nom; Сумма = savdo; Расчётные KPI = hisob; + оклад. */
function KpiCardExpanded({
  card,
  baseSalary
}: {
  card: KpiDetailCard;
  baseSalary?: number | null;
}) {
  const v = kpiCardVisibility(card);
  const showBase = baseSalary != null && hasFinitePositive(baseSalary);
  return (
    <div className="flex w-[220px] shrink-0 flex-col gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 dark:bg-muted/30">
      {v.showGroup ? (
        <Row label="Группа" value={card.groupName} valueClass="font-semibold text-[11.5px] leading-snug" />
      ) : null}
      {v.showItem ? (
        <Row label="KPI" value={String(card.itemName)} valueClass="text-[11.5px] text-muted-foreground" />
      ) : null}
      {showBase ? <Row label="Оклад" value={`${fmt(baseSalary!)} UZS`} /> : null}
      {v.showSalesSum && v.salesSum != null ? (
        <Row label="Сумма" value={`${fmt(v.salesSum)} UZS`} valueClass="font-bold text-[13px]" />
      ) : null}
      {v.showPlanCost ? <Row label="План" value={fmt(card.plan.cost!)} /> : null}
      {v.showPct && card.pct != null ? (
        <Row
          label="Выполнение"
          value={`${money(card.pct, 1)}%`}
          valueClass={cn("font-semibold", card.pct >= 100 ? "text-emerald-500" : undefined)}
        />
      ) : null}
      {v.metrics.map((m) => (
        <Row key={m.key} label={m.label} value={metricText(m.plan, m.fact)} />
      ))}
      {v.showCalculated ? (
        <div className="mt-1 border-t border-border/60 pt-1.5">
          <Row
            label="Расчётные KPI"
            value={`${fmt(card.salary)} UZS`}
            valueClass="font-semibold text-emerald-500"
          />
        </div>
      ) : null}
    </div>
  );
}

function hasFinitePositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

function ArticleCalcCard({
  line,
  planDays,
  workedDays,
  itemParts
}: {
  line: FocusLine;
  planDays?: number | null;
  workedDays?: number | null;
  itemParts?: Record<string, number> | null;
}) {
  const reason = lineReasonText(line);
  const steps = buildArticleCalcSteps({
    itemId: line.item_id,
    amount: line.amount,
    formula: line.formula_snapshot,
    planDays,
    workedDays,
    itemParts
  });
  return (
    <div className="mx-auto w-full max-w-[360px] space-y-2">
      <div className="rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 dark:bg-muted/30">
        <p className="mb-2 text-[12.5px] font-semibold text-foreground">{line.item_name}</p>
        <div className="space-y-1.5">
          {steps.map((s) => (
            <Row
              key={s.key}
              label={s.label}
              value={typeof s.value === "number" ? (s.key === "plan" || s.key === "worked" ? String(s.value) : `${fmt(s.value)}${s.key === "result" || s.key === "full" || s.key === "daily" ? " UZS" : ""}`) : s.value}
              valueClass={cn(
                s.tone === "success" && "font-semibold text-emerald-500",
                s.tone === "strong" && "font-semibold",
                s.tone === "muted" && "text-[11px] text-muted-foreground",
                s.key === "formula" && "break-all text-left font-mono text-[10.5px] leading-snug"
              )}
            />
          ))}
        </div>
      </div>
      {reason ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
          {reason}
        </p>
      ) : null}
      {line.explain ? <ExplainView explain={line.explain} /> : null}
    </div>
  );
}

export function PayrollRecordFocusPanel({
  line,
  kpiBoard,
  lines,
  bonusLinks,
  kpiGroups,
  tradeDirection,
  baseSalary,
  planDays,
  workedDays,
  itemParts,
  kpi,
  onShowAll
}: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const lineIsKpi = isKpiFocusLine(line);
  const onlyItemId = line == null || kpiBoard ? null : lineIsKpi ? line.item_id : -1;
  const cards = buildKpiDetailCards({
    links: bonusLinks,
    groups: kpiGroups,
    lines,
    kpi,
    onlyItemId
  });
  const showKpiUi = kpiBoard || line == null || lineIsKpi;
  const showArticleDetail = line != null && !lineIsKpi;
  const showToggle = showKpiUi && cards.length > 0;

  if (!cards.length && !line && !kpiBoard) return null;

  return (
    <div className="space-y-3">
      {!showArticleDetail ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-foreground">
              {tradeDirection ? `Направления торговли — ${tradeDirection}` : "KPI по группам"}
            </p>
            {showKpiUi && cards.length > 1 && detailsOpen ? (
              <p className="text-[11.5px] text-muted-foreground">Только тип метрики из плана</p>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            {lineIsKpi && !kpiBoard ? (
              <button type="button" className="text-[12px] text-[var(--pr-brand-600)] hover:underline" onClick={onShowAll}>
                Все KPI
              </button>
            ) : null}
            {showToggle ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--pr-brand-600)] hover:underline"
                onClick={() => setDetailsOpen((v) => !v)}
                aria-expanded={detailsOpen}
              >
                {detailsOpen ? "Закрыть все" : "Открыть все"}
                <ChevronDown className={cn("h-3.5 w-3.5 transition", detailsOpen && "rotate-180")} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showKpiUi ? (
        cards.length ? (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {cards.map((c) =>
              detailsOpen ? (
                <KpiCardExpanded key={c.groupId} card={c} baseSalary={baseSalary} />
              ) : (
                <KpiCardCollapsed key={c.groupId} card={c} />
              )
            )}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[13px] text-muted-foreground">
            Нет данных KPI по группам для этой записи. Пересчитайте зарплату или проверьте назначения бонусов.
          </p>
        )
      ) : null}

      {showArticleDetail ? (
        <ArticleCalcCard line={line} planDays={planDays} workedDays={workedDays} itemParts={itemParts} />
      ) : null}
    </div>
  );
}
