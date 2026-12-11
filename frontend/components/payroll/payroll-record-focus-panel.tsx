"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { buildArticleCalcSteps } from "@/lib/payroll/payroll-article-calc.logic";
import { buildAllowanceBoardCards } from "@/lib/payroll/payroll-allowance-board.logic";
import {
  buildKpiDetailCards,
  isKpiFocusLine,
  lineReasonText,
  type BonusLink,
  type KpiBucket
} from "@/lib/payroll/payroll-record-dialog.logic";
import {
  ArticleCardCollapsed,
  ArticleCardExpanded,
  FocusRow,
  KpiCardCollapsed,
  KpiCardExpanded
} from "@/components/payroll/payroll-record-focus-cards";
import type { Explain } from "@/lib/payroll/payroll-scheme-types";
import { money } from "@/lib/payroll/payroll-api";
import { cn } from "@/lib/utils";

type FocusLine = {
  item_id: number;
  item_name: string;
  item_type?: string;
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
  allowancesBoard?: boolean;
  lines: FocusLine[];
  bonusLinks: BonusLink[];
  kpiGroups: Array<{ id: number; name: string }>;
  tradeDirection?: string | null;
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
  const showManualNote =
    Boolean(reason) && (line.is_manual_override || line.source === "manual" || line.source === "config");
  const steps = buildArticleCalcSteps({
    itemId: line.item_id,
    amount: line.amount,
    planDays,
    workedDays,
    itemParts
  });
  return (
    <div className="w-full space-y-2">
      <div className="rounded-xl border border-border/80 bg-muted/40 px-4 py-3.5 dark:bg-muted/30">
        <p className="mb-3 text-[14px] font-semibold tracking-tight text-foreground">{line.item_name}</p>
        <div className="space-y-2.5">
          {steps.map((s) => (
            <FocusRow
              key={s.key}
              label={s.label}
              value={
                typeof s.value === "number"
                  ? s.key === "plan" || s.key === "worked"
                    ? String(s.value)
                    : `${money(s.value)}${s.key === "result" || s.key === "full" || s.key === "daily" ? " UZS" : ""}`
                  : s.value
              }
              valueClass={cn(
                s.tone === "success" && "text-[13.5px] font-semibold text-[var(--salec-color-status-success)]",
                s.tone === "strong" && "font-semibold"
              )}
            />
          ))}
        </div>
      </div>
      {showManualNote ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
          {reason}
        </p>
      ) : null}
    </div>
  );
}

export function PayrollRecordFocusPanel({
  line,
  kpiBoard,
  allowancesBoard,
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
  const [detailsOpen, setDetailsOpen] = useState(!allowancesBoard);
  const lineIsKpi = isKpiFocusLine(line);
  const onlyItemId = line == null || kpiBoard || allowancesBoard ? null : lineIsKpi ? line.item_id : -1;
  const cards = buildKpiDetailCards({
    links: bonusLinks,
    groups: kpiGroups,
    lines,
    kpi,
    onlyItemId
  });
  const allowanceCards = allowancesBoard
    ? buildAllowanceBoardCards({ lines, links: bonusLinks, groups: kpiGroups, kpi })
    : [];
  const showKpiUi = !allowancesBoard && (kpiBoard || line == null || lineIsKpi);
  const showArticleDetail = !allowancesBoard && line != null && !lineIsKpi;
  const showToggle = allowancesBoard
    ? allowanceCards.length > 0
    : showKpiUi && cards.length > 0;

  if (!cards.length && !line && !kpiBoard && !allowancesBoard) return null;

  return (
    <div className="space-y-3">
      {!showArticleDetail ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-foreground">
              {allowancesBoard
                ? "Надбавки"
                : tradeDirection
                  ? `Направления торговли — ${tradeDirection}`
                  : "KPI по группам"}
            </p>
            {allowancesBoard ? (
              <p className="text-[11.5px] text-muted-foreground">Все статьи надбавок · KPI — детально</p>
            ) : showKpiUi && cards.length > 1 && detailsOpen ? (
              <p className="text-[11.5px] text-muted-foreground">Детали по группам KPI</p>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            {lineIsKpi && !kpiBoard && !allowancesBoard ? (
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

      {allowancesBoard ? (
        allowanceCards.length ? (
          <div className="min-w-0 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {allowanceCards.map((c) =>
              c.kind === "article" ? (
                detailsOpen ? (
                  <ArticleCardExpanded
                    key={`a-${c.itemId}`}
                    card={c}
                    planDays={planDays}
                    workedDays={workedDays}
                    itemParts={itemParts}
                  />
                ) : (
                  <ArticleCardCollapsed key={`a-${c.itemId}`} card={c} />
                )
              ) : detailsOpen ? (
                <KpiCardExpanded key={`k-${c.card.groupId}`} card={c.card} baseSalary={baseSalary} />
              ) : (
                <KpiCardCollapsed key={`k-${c.card.groupId}`} card={c.card} />
              )
            )}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[13px] text-muted-foreground">
            Нет надбавок для этой записи.
          </p>
        )
      ) : null}

      {showKpiUi ? (
        cards.length ? (
          <div className="min-w-0 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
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
