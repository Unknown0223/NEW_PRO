"use client";

import { money } from "@/lib/payroll/payroll-api";
import {
  kpiGroupMetrics,
  lineReasonText,
  resolveKpiGroupIdForItem,
  type BonusLink,
  type KpiBucket
} from "@/lib/payroll/payroll-record-dialog.logic";
import type { Explain } from "@/lib/payroll/payroll-scheme-types";
import { ExplainView } from "@/components/payroll/schemes/scheme-preview";
import { PayrollModalSection } from "@/components/payroll/kit/payroll-kit-modal";

type FocusLine = {
  item_id: number;
  item_name: string;
  amount: number;
  source: string;
  formula_snapshot: string | null;
  is_manual_override: boolean;
  note: string | null;
  explain?: Explain | null;
};

type Props = {
  line: FocusLine;
  bonusLinks: BonusLink[];
  kpiGroups: Array<{ id: number; name: string }>;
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

export function PayrollRecordFocusPanel({ line, bonusLinks, kpiGroups, kpi, onShowAll }: Props) {
  const groupId = resolveKpiGroupIdForItem(bonusLinks, line.item_id);
  const groupName = groupId != null ? kpiGroups.find((g) => g.id === groupId)?.name ?? null : null;
  const metrics = kpiGroupMetrics(kpi, groupId);
  const reason = lineReasonText(line);

  return (
    <PayrollModalSection
      title={
        <span className="flex w-full items-center justify-between gap-2">
          <span>Детали: {line.item_name}</span>
          <button type="button" className="text-[12px] font-normal text-[var(--pr-brand-600)] hover:underline" onClick={onShowAll}>
            Все статьи
          </button>
        </span>
      }
    >
      <div className="space-y-2 text-[13px]">
        <div className="flex flex-wrap gap-4">
          <span>
            Сумма: <strong className="tabular-nums">{money(line.amount, 2)}</strong>
          </span>
          {groupName ? (
            <span>
              KPI-группа: <strong>{groupName}</strong>
            </span>
          ) : null}
          {metrics.pct != null ? (
            <span>
              Вып.: <strong className="tabular-nums">{money(metrics.pct, 1)}%</strong>
              {" · "}
              {money(metrics.fact?.cost ?? 0)} / {money(metrics.plan?.cost ?? 0)}
            </span>
          ) : null}
        </div>
        {reason ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
            Причина: {reason}
          </p>
        ) : null}
        {line.explain ? (
          <ExplainView explain={line.explain} />
        ) : line.formula_snapshot ? (
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--pr-line)] bg-muted/40 p-2 font-mono text-[11.5px] text-muted-foreground">
            {line.formula_snapshot}
          </pre>
        ) : (
          <p className="text-[12px] text-muted-foreground">Формула не задана — сумма вводится вручную.</p>
        )}
      </div>
    </PayrollModalSection>
  );
}
