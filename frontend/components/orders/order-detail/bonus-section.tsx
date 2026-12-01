"use client";

import type { OrderDetailRow } from "@/components/orders/order-detail-view";
import { formatBonusRuleSnapshotLine } from "@/components/orders/order-bonus-snapshot-types";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { cn } from "@/lib/utils";
import { useState } from "react";

export function OrderBonusSection({
  data,
  itemAggregates,
  canEditOrderLines,
  editingLines,
  bonusGiftError,
  bonusGiftPending,
  onBonusGiftChange
}: {
  data: OrderDetailRow;
  itemAggregates: {
    paidQty: number;
    paidTotal: number;
    bonusQty: number;
    bonusTotal: number;
  };
  canEditOrderLines: boolean;
  editingLines: boolean;
  bonusGiftError: string | null;
  bonusGiftPending: boolean;
  onBonusGiftChange: (ruleId: number, productId: number) => void;
}) {
  const [activeTab, setActiveTab] = useState<"summary" | "bonuses">("summary");
  const paidItems = data.items.filter((i) => !i.is_bonus);
  const bonusItems = data.items.filter((i) => i.is_bonus);
  const discountDisplay =
    Number(data.discount_sum ?? 0) > 0
      ? formatNumberGrouped(data.discount_sum, { maxFractionDigits: 0 })
      : "0.00%";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("summary")}
          className={cn(
            "flex-1 px-2 py-2.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
            activeTab === "summary"
              ? "bg-teal-600 text-white"
              : "bg-card text-foreground hover:bg-muted/50"
          )}
        >
          Итог по заказам
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("bonuses")}
          className={cn(
            "flex-1 px-2 py-2.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
            activeTab === "bonuses"
              ? "bg-teal-600 text-white"
              : "bg-card text-foreground hover:bg-muted/50"
          )}
        >
          Бонусы
        </button>
      </div>

      {data.apply_bonus ? (
        <div className="border-b border-border/60 bg-emerald-50 px-3 py-1.5 dark:bg-emerald-950/30">
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
            ✓ Авто бонус включен
          </span>
        </div>
      ) : null}

      <div className="p-2.5 sm:p-3">
        {activeTab === "summary" ? (
          <div className="space-y-2">
            {paidItems.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">Нет платных позиций</p>
            ) : (
              paidItems.map((i) => (
                <div
                  key={i.id}
                  className="flex items-start justify-between gap-2 border-b border-border/60 py-1.5 last:border-0"
                >
                  <span
                    className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground [overflow-wrap:anywhere]"
                    title={i.name}
                  >
                    {i.name}
                  </span>
                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-medium text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                      {formatNumberGrouped(i.qty, { maxFractionDigits: 0 })} шт
                    </span>
                    <span className="text-xs font-medium tabular-nums">
                      {formatNumberGrouped(i.total, { maxFractionDigits: 0 })} сум
                    </span>
                  </div>
                </div>
              ))
            )}
            <div className="flex items-center justify-between gap-2 rounded-md bg-teal-700 px-2 py-1.5 font-medium text-white">
              <span className="text-xs">Итого</span>
              <div className="flex items-center gap-2">
                <span className="rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-medium">
                  {formatNumberGrouped(String(itemAggregates.paidQty), { maxFractionDigits: 0 })}
                </span>
                <span className="text-xs font-medium tabular-nums">
                  {formatNumberGrouped(String(itemAggregates.paidTotal), { maxFractionDigits: 0 })} сум
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-muted-foreground">Скидка</span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                {discountDisplay}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {(data.applied_bonus_rules_snapshot?.length ?? 0) > 0 ? (
              <div className="mb-4 rounded-lg border border-border/70 bg-muted/20 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Применённые правила (на момент заказа)
                </p>
                <ul className="space-y-1.5 text-sm">
                  {data.applied_bonus_rules_snapshot!.map((s) => (
                    <li key={`${s.rule_id}-${s.captured_at}`} className="text-foreground">
                      {formatBonusRuleSnapshotLine(s)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {canEditOrderLines && (data.bonus_gift_swap_options?.length ?? 0) > 0 && !editingLines ? (
              <div className="mb-4 space-y-3 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.04] p-3">
                <p className="text-sm font-semibold">Замена бонус-подарка</p>
                {bonusGiftError ? (
                  <p className="text-xs text-destructive" role="alert">
                    {bonusGiftError}
                  </p>
                ) : null}
                {(data.bonus_gift_swap_options ?? []).map((opt) => (
                  <div key={opt.bonus_rule_id} className="space-y-1">
                    <p className="text-xs font-medium">{opt.rule_name}</p>
                    <select
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={String(opt.chosen_product_id)}
                      disabled={bonusGiftPending}
                      onChange={(e) => {
                        const pid = Number.parseInt(e.target.value, 10);
                        if (Number.isFinite(pid) && pid > 0) {
                          onBonusGiftChange(opt.bonus_rule_id, pid);
                        }
                      }}
                    >
                      {opt.products.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.sku} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            ) : null}

            {bonusItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">Бонусные позиции отсутствуют</p>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-border/60 pb-2 text-xs text-muted-foreground">
                  <span>Название</span>
                  <span>Кол-во</span>
                  <span>Сумма</span>
                </div>
                {bonusItems.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm">{i.name}</span>
                    <span className="rounded bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                      {formatNumberGrouped(i.qty, { maxFractionDigits: 3 })}
                    </span>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {formatNumberGrouped(i.total, { maxFractionDigits: 2 })} So&apos;m
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                  <span className="text-sm font-semibold">Итоги</span>
                  <div className="flex items-center gap-4">
                    <span className="rounded bg-teal-600 px-2 py-0.5 text-xs font-medium text-white">
                      {formatNumberGrouped(String(itemAggregates.bonusQty), { maxFractionDigits: 3 })}
                    </span>
                    <span className="rounded bg-teal-600 px-3 py-1 text-xs font-medium text-white">
                      {formatNumberGrouped(String(itemAggregates.bonusTotal), { maxFractionDigits: 2 })} So&apos;m
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
