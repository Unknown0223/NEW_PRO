"use client";

import { AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAYROLL_CHECKBOX } from "@/components/payroll/kit/payroll-kit-modal";
import {
  consignmentRowKey,
  sum,
  toNum
} from "@/components/staff/consignment-limits/consignment-limit-shared";

export type ConsignmentLimitBulkSource = "month" | "plan";
export type ConsignmentLimitBulkYm = { year: number; month: number };
export type ConsignmentLimitBulkRow = {
  slot_id: number;
  user_id: number;
  code: string | null;
  name: string;
  supervisor_name: string | null;
  consignment: boolean;
  current_limit: string | null;
  outstanding: string;
  basis: string | null;
  proposed_limit: string | null;
};

const TH =
  "sticky top-0 z-10 bg-[var(--pr-head)] px-3 py-2 text-left text-[11.5px] font-semibold text-muted-foreground";
const TD = "border-t border-[var(--pr-line)] px-3 py-2 text-[12.5px]";

type Props = {
  source: ConsignmentLimitBulkSource;
  ym: ConsignmentLimitBulkYm;
  ready: boolean;
  loading: boolean;
  rows: ConsignmentLimitBulkRow[];
  applicable: ConsignmentLimitBulkRow[];
  excluded: Set<number>;
  allOn: boolean;
  onToggle: (id: number) => void;
  onToggleAll: () => void;
};

export function ConsignmentLimitBulkTable({
  source,
  ym,
  ready,
  loading,
  rows,
  applicable,
  excluded,
  allOn,
  onToggle,
  onToggleAll
}: Props) {
  return (
    <div className="max-h-[46vh] overflow-auto rounded-xl border border-[var(--pr-border)]">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={cn(TH, "w-10")}>
              <input
                type="checkbox"
                aria-label="Выбрать всех"
                className={PAYROLL_CHECKBOX}
                checked={allOn}
                disabled={applicable.length === 0}
                onChange={onToggleAll}
              />
            </th>
            <th className={TH}>Агент</th>
            <th className={TH}>Супервайзер</th>
            <th className={cn(TH, "text-right")}>Текущий лимит</th>
            <th className={cn(TH, "text-right")}>Использовано</th>
            <th className={cn(TH, "text-right")}>
              {source === "month"
                ? `Лимит за ${String(ym.month).padStart(2, "0")}.${ym.year}`
                : "Сумма плана"}
            </th>
            <th className={cn(TH, "text-right")}>Новый лимит</th>
          </tr>
        </thead>
        <tbody>
          {!ready ? (
            <tr>
              <td colSpan={7} className="px-3 py-8 text-center text-[12.5px] text-muted-foreground">
                Укажите процент
              </td>
            </tr>
          ) : loading ? (
            <tr>
              <td colSpan={7} className="px-3 py-8 text-center text-[12.5px] text-muted-foreground">
                Загрузка…
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-3 py-8 text-center text-[12.5px] text-muted-foreground">
                Агентов не найдено
              </td>
            </tr>
          ) : (
            rows.map((r) => {
              const can = r.proposed_limit != null;
              const rowKey = consignmentRowKey({ slot_id: r.slot_id, id: r.user_id });
              const on = can && !excluded.has(rowKey);
              const before = toNum(r.current_limit);
              const after = toNum(r.proposed_limit);
              const belowUsed = can && after < toNum(r.outstanding);
              return (
                <tr
                  key={rowKey}
                  className={cn(
                    "transition-colors hover:bg-[var(--pr-row-hover)]",
                    !can && "opacity-55",
                    can && !on && "opacity-70"
                  )}
                >
                  <td className={TD}>
                    <input
                      type="checkbox"
                      aria-label={r.name}
                      className={PAYROLL_CHECKBOX}
                      checked={on}
                      disabled={!can}
                      onChange={() => onToggle(rowKey)}
                    />
                  </td>
                  <td className={TD}>
                    <span className="font-medium text-foreground">{r.name}</span>
                    {!r.consignment ? (
                      <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                        консигнация выкл.
                      </span>
                    ) : null}
                  </td>
                  <td className={cn(TD, "text-muted-foreground")}>{r.supervisor_name ?? "—"}</td>
                  <td className={cn(TD, "text-right tabular-nums")}>
                    {r.current_limit != null ? sum(r.current_limit) : "не задан"}
                  </td>
                  <td className={cn(TD, "text-right tabular-nums text-muted-foreground")}>
                    {sum(r.outstanding)}
                  </td>
                  <td className={cn(TD, "text-right tabular-nums text-muted-foreground")}>
                    {r.basis != null ? sum(r.basis) : "нет данных"}
                  </td>
                  <td className={cn(TD, "text-right tabular-nums")}>
                    {can ? (
                      <span
                        className="inline-flex items-center gap-1 font-bold"
                        title={
                          belowUsed
                            ? "Новый лимит меньше уже использованной суммы — новые заказы в консигнацию будут недоступны"
                            : undefined
                        }
                      >
                        {belowUsed ? <AlertTriangle className="size-3.5 text-amber-600" /> : null}
                        {after > before ? (
                          <ArrowUpRight className="size-3.5 text-[var(--pr-brand-600)]" />
                        ) : after < before ? (
                          <ArrowDownRight className="size-3.5 text-rose-600" />
                        ) : null}
                        <span
                          className={
                            after > before
                              ? "text-[var(--pr-brand-700)]"
                              : after < before
                                ? "text-rose-600"
                                : "text-foreground"
                          }
                        >
                          {sum(after)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">пропуск</span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
