"use client";

import { money } from "@/lib/payroll/payroll-api";
import { buildArticleCalcSteps } from "@/lib/payroll/payroll-article-calc.logic";
import {
  kpiCardVisibility,
  lineReasonText,
  type KpiDetailCard
} from "@/lib/payroll/payroll-record-dialog.logic";
import type { AllowanceArticleCard } from "@/lib/payroll/payroll-allowance-board.logic";
import { cn } from "@/lib/utils";

function fmt(n: number): string {
  return money(n);
}

export function FocusRow({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-[12.5px] leading-5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 break-words text-right tabular-nums text-foreground", valueClass)}>{value}</span>
    </div>
  );
}

function metricText(plan: number | null, fact: number | null): string {
  if (plan != null && fact != null) return `${fmt(plan)} / ${fmt(fact)}`;
  if (plan != null) return fmt(plan);
  if (fact != null) return fmt(fact);
  return "—";
}

export function KpiCardCollapsed({ card }: { card: KpiDetailCard }) {
  return (
    <div className="flex min-w-[260px] max-w-[340px] shrink-0 items-center justify-between gap-4 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 dark:bg-muted/30">
      <div className="min-w-0">
        <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">Группа KPI</p>
        <p className="truncate text-[12.5px] font-semibold leading-snug text-foreground" title={card.groupName}>
          {card.groupName}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[13px] font-semibold tabular-nums text-[var(--salec-color-status-success)]">{fmt(card.salary)} UZS</p>
        <p className="text-[10.5px] text-muted-foreground">Расчётные KPI</p>
      </div>
    </div>
  );
}

export function KpiCardExpanded({ card, baseSalary }: { card: KpiDetailCard; baseSalary?: number | null }) {
  const v = kpiCardVisibility(card);
  const showBase = baseSalary != null && Number.isFinite(baseSalary);
  return (
    <div className="flex w-[240px] shrink-0 flex-col gap-1.5 rounded-xl border border-border/80 bg-muted/40 px-3.5 py-3 dark:bg-muted/30">
      {v.showGroup ? (
        <FocusRow label="Группа" value={card.groupName} valueClass="font-semibold text-[12px] leading-snug" />
      ) : null}
      {v.showItem ? (
        <FocusRow label="KPI" value={String(card.itemName)} valueClass="text-[11.5px] text-muted-foreground" />
      ) : null}
      {showBase ? <FocusRow label="Оклад" value={`${fmt(baseSalary!)} UZS`} /> : null}
      {v.showSalesSum && v.salesSum != null ? (
        <FocusRow label="Сумма" value={`${fmt(v.salesSum)} UZS`} valueClass="font-bold text-[13px]" />
      ) : null}
      {v.showPlanCost && v.planCost != null ? <FocusRow label="План" value={fmt(v.planCost)} /> : null}
      {v.showPct && card.pct != null ? (
        <FocusRow
          label="Выполнение"
          value={`${money(card.pct, 1)}%`}
          valueClass={cn("font-semibold", card.pct >= 100 ? "text-[var(--salec-color-status-success)]" : undefined)}
        />
      ) : null}
      {v.metrics.map((m) => (
        <FocusRow key={m.key} label={m.label} value={metricText(m.plan, m.fact)} />
      ))}
      {v.showCalculated ? (
        <div className="mt-1 border-t border-border/60 pt-1.5">
          <FocusRow label="Расчётные KPI" value={`${fmt(card.salary)} UZS`} valueClass="font-semibold text-[var(--salec-color-status-success)]" />
        </div>
      ) : null}
    </div>
  );
}

export function ArticleCardCollapsed({ card }: { card: AllowanceArticleCard }) {
  return (
    <div className="flex min-w-[240px] max-w-[320px] shrink-0 items-center justify-between gap-4 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 dark:bg-muted/30">
      <div className="min-w-0">
        <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">Надбавка</p>
        <p className="truncate text-[12.5px] font-semibold leading-snug text-foreground" title={card.name}>
          {card.name}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[13px] font-semibold tabular-nums text-[var(--salec-color-status-success)]">{fmt(card.amount)} UZS</p>
      </div>
    </div>
  );
}

export function ArticleCardExpanded({
  card,
  planDays,
  workedDays,
  itemParts
}: {
  card: AllowanceArticleCard;
  planDays?: number | null;
  workedDays?: number | null;
  itemParts?: Record<string, number> | null;
}) {
  const steps = buildArticleCalcSteps({
    itemId: card.itemId,
    amount: card.amount,
    planDays,
    workedDays,
    itemParts
  });
  const reason = lineReasonText({
    item_id: card.itemId,
    source: card.source,
    formula_snapshot: card.formula_snapshot,
    is_manual_override: card.is_manual_override,
    note: card.note,
    amount: card.amount
  });
  const showManualNote =
    Boolean(reason) && (card.is_manual_override || card.source === "manual" || card.source === "config");
  return (
    <div className="flex w-[260px] shrink-0 flex-col gap-1.5 rounded-xl border border-border/80 bg-muted/40 px-3.5 py-3 dark:bg-muted/30">
      <p className="mb-1 text-[13px] font-semibold text-foreground">{card.name}</p>
      {steps.map((s) => (
        <FocusRow
          key={s.key}
          label={s.label}
          value={
            typeof s.value === "number"
              ? s.key === "plan" || s.key === "worked"
                ? String(s.value)
                : `${fmt(s.value)}${s.key === "result" || s.key === "full" || s.key === "daily" ? " UZS" : ""}`
              : s.value
          }
          valueClass={cn(
            s.tone === "success" && "font-semibold text-[var(--salec-color-status-success)]",
            s.tone === "strong" && "font-semibold"
          )}
        />
      ))}
      {showManualNote ? <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-200">{reason}</p> : null}
    </div>
  );
}
