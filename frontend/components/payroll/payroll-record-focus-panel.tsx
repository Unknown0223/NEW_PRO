"use client";

import { money } from "@/lib/payroll/payroll-api";
import {
  buildKpiDetailCards,
  lineReasonText,
  type BonusLink,
  type KpiBucket,
  type KpiDetailCard
} from "@/lib/payroll/payroll-record-dialog.logic";
import type { Explain } from "@/lib/payroll/payroll-scheme-types";
import { ExplainView } from "@/components/payroll/schemes/scheme-preview";
import { PayrollModalSection } from "@/components/payroll/kit/payroll-kit-modal";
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
  /** null = barcha KPI; FocusLine = shu maqola (KPI bo‘lsa kartochka) */
  line: FocusLine | null;
  lines: FocusLine[];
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
  onSelectItem?: (itemId: number) => void;
};

const METRICS: Array<{ key: keyof KpiBucket; label: string }> = [
  { key: "count", label: "Количество" },
  { key: "volume", label: "Объем" },
  { key: "acb", label: "АКБ" },
  { key: "order_count", label: "Кол-во заказов" }
];

function fmt(n: number | undefined): string {
  if (n == null || n === 0) return "—";
  return money(n);
}

function KpiCard({ card, active, onClick }: { card: KpiDetailCard; active?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-w-[200px] flex-1 flex-col gap-2 rounded-xl border bg-card p-3 text-left shadow-sm transition",
        active ? "border-[var(--pr-brand-600)] ring-1 ring-[var(--pr-brand-600)]" : "border-[var(--pr-border)] hover:border-[var(--pr-brand-600)]/50"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-semibold leading-snug text-foreground">{card.groupName}</p>
        <p className="shrink-0 text-[13px] font-bold tabular-nums text-foreground">{money(card.salary)} UZS</p>
      </div>
      <div className="space-y-1 border-t border-[var(--pr-line)] pt-2">
        <div className="flex justify-between gap-2 text-[12px]">
          <span className="text-muted-foreground">План</span>
          <span className="tabular-nums font-medium">{fmt(card.plan.cost)}</span>
        </div>
        <div className="flex justify-between gap-2 text-[12px]">
          <span className="text-muted-foreground">Факт</span>
          <span className="tabular-nums font-medium">{fmt(card.fact.cost)}</span>
        </div>
        <div className="flex justify-between gap-2 text-[12px]">
          <span className="text-muted-foreground">Выполнение</span>
          <span className={cn("tabular-nums font-semibold", (card.pct ?? 0) >= 100 ? "text-emerald-600" : "text-foreground")}>
            {card.pct != null ? `${money(card.pct, 1)}%` : "—"}
          </span>
        </div>
      </div>
      <div className="space-y-0.5 border-t border-[var(--pr-line)] pt-2">
        {METRICS.map((m) => (
          <div key={m.key} className="flex justify-between gap-2 text-[11.5px]">
            <span className="text-muted-foreground">{m.label}</span>
            <span className="tabular-nums text-muted-foreground">
              {fmt(card.plan[m.key])} <span className="opacity-50">/</span> {fmt(card.fact[m.key])}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--pr-line)] pt-2 text-[12px]">
        <span className="text-muted-foreground">Начислено (зарплата)</span>
        <span className="font-semibold tabular-nums text-emerald-600">{money(card.salary)} UZS</span>
      </div>
      {card.itemName ? <p className="text-[10.5px] text-muted-foreground">Статья: {card.itemName}</p> : null}
    </button>
  );
}

export function PayrollRecordFocusPanel({ line, lines, bonusLinks, kpiGroups, kpi, onShowAll, onSelectItem }: Props) {
  const onlyItemId = line == null ? null : line.source === "kpi" ? line.item_id : -1;
  const cards = buildKpiDetailCards({
    links: bonusLinks,
    groups: kpiGroups,
    lines,
    kpi,
    onlyItemId
  });
  const reason = lineReasonText(line ?? undefined);
  const title =
    line == null ? "KPI по группам" : line.source === "kpi" ? `KPI: ${line.item_name}` : `Детали: ${line.item_name}`;

  if (!cards.length && !line) return null;

  return (
    <PayrollModalSection
      title={
        <span className="flex w-full items-center justify-between gap-2">
          <span>{title}</span>
          {line != null ? (
            <button type="button" className="text-[12px] font-normal text-[var(--pr-brand-600)] hover:underline" onClick={onShowAll}>
              Все статьи
            </button>
          ) : null}
        </span>
      }
    >
      <div className="space-y-3">
        {cards.length ? (
          <div className="flex flex-wrap gap-3">
            {cards.map((c) => (
              <KpiCard
                key={c.groupId}
                card={c}
                active={line?.item_id === c.itemId}
                onClick={onSelectItem ? () => onSelectItem(c.itemId) : undefined}
              />
            ))}
          </div>
        ) : null}

        {line ? (
          <div className="space-y-2 text-[13px]">
            {reason ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                Причина: {reason}
              </p>
            ) : null}
            {line.explain ? (
              <ExplainView explain={line.explain} />
            ) : line.formula_snapshot ? (
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--pr-line)] bg-muted/40 p-2 font-mono text-[11.5px] text-muted-foreground">
                {line.formula_snapshot}
              </pre>
            ) : !cards.length ? (
              <p className="text-[12px] text-muted-foreground">Формула не задана — сумма вводится вручную.</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </PayrollModalSection>
  );
}
