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
  /** true = faqat KPI kartochkalari (skrinshotdagi modal) */
  kpiBoard?: boolean;
  lines: FocusLine[];
  bonusLinks: BonusLink[];
  kpiGroups: Array<{ id: number; name: string }>;
  tradeDirection?: string | null;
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

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12px] leading-5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 text-right tabular-nums text-foreground", valueClass)}>{value}</span>
    </div>
  );
}

/** Bitta KPI guruhiga tegishli kartochka — faqat shu guruh plan/fact/oylik. */
function KpiCard({ card, active, onClick }: { card: KpiDetailCard; active?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-[220px] shrink-0 flex-col gap-1.5 rounded-lg border bg-muted/40 px-3 py-2.5 text-left transition dark:bg-muted/30",
        active ? "border-emerald-500/80 ring-1 ring-emerald-500/40" : "border-border/80 hover:border-emerald-500/50"
      )}
    >
      <Row label="Группа" value={card.groupName} valueClass="font-semibold text-[11.5px] leading-snug" />
      <Row label="KPI" value={card.itemName ? `(${card.itemName})` : "—"} valueClass="text-[11.5px] text-muted-foreground" />
      <Row label="Сумма" value={`${money(card.salary)} UZS`} valueClass="font-bold text-[13px]" />
      <Row label="План" value={fmt(card.plan.cost)} />
      <Row label="Факт" value={fmt(card.fact.cost)} />
      <Row
        label="Выполнение"
        value={card.pct != null ? `${money(card.pct, 1)}%` : "—"}
        valueClass={cn("font-semibold", (card.pct ?? 0) >= 100 ? "text-emerald-500" : undefined)}
      />
      {METRICS.map((m) => (
        <Row key={m.key} label={m.label} value={fmt(card.fact[m.key])} />
      ))}
      <div className="mt-1 border-t border-border/60 pt-1.5">
        <Row label="Расчётные KPI" value={`${money(card.salary)} UZS`} valueClass="font-semibold text-emerald-500" />
      </div>
    </button>
  );
}

export function PayrollRecordFocusPanel({
  line,
  kpiBoard,
  lines,
  bonusLinks,
  kpiGroups,
  tradeDirection,
  kpi,
  onShowAll,
  onSelectItem
}: Props) {
  const onlyItemId = line == null || kpiBoard ? null : line.source === "kpi" ? line.item_id : -1;
  const cards = buildKpiDetailCards({
    links: bonusLinks,
    groups: kpiGroups,
    lines,
    kpi,
    onlyItemId
  });
  const reason = lineReasonText(line ?? undefined);

  if (!cards.length && !line && !kpiBoard) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-foreground">
            {kpiBoard || line?.source === "kpi"
              ? tradeDirection
                ? `Направления торговли — ${tradeDirection}`
                : "KPI по группам"
              : line
                ? `Детали: ${line.item_name}`
                : "KPI по группам"}
          </p>
          {cards.length > 1 ? (
            <p className="text-[11.5px] text-muted-foreground">Каждая карточка — только одна KPI-группа</p>
          ) : null}
        </div>
        {line != null && !kpiBoard ? (
          <button type="button" className="text-[12px] text-[var(--pr-brand-600)] hover:underline" onClick={onShowAll}>
            Все KPI
          </button>
        ) : null}
      </div>

      {cards.length ? (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {cards.map((c) => (
            <KpiCard
              key={c.groupId}
              card={c}
              active={line?.item_id === c.itemId}
              onClick={onSelectItem ? () => onSelectItem(c.itemId) : undefined}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[13px] text-muted-foreground">
          Нет данных KPI по группам для этой записи. Пересчитайте зарплату или проверьте назначения бонусов.
        </p>
      )}

      {line && line.source !== "kpi" ? (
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
          ) : (
            <p className="text-[12px] text-muted-foreground">Формула не задана — сумма вводится вручную.</p>
          )}
        </div>
      ) : null}

      {line?.source === "kpi" && (line.explain || line.formula_snapshot) ? (
        <div className="space-y-2">
          {line.explain ? <ExplainView explain={line.explain} /> : null}
          {!line.explain && line.formula_snapshot ? (
            <pre className="max-h-28 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--pr-line)] bg-muted/40 p-2 font-mono text-[11px] text-muted-foreground">
              {line.formula_snapshot}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
