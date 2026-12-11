"use client";

import type { OrderDetailRow, OrderItemRow } from "@/components/orders/order-detail-view";
import {
  blockFromQty,
  computeItemTotals,
  groupItemsByCategory,
  parseOrderItemNum
} from "@/components/orders/orders-list/order-items-grouping";
import { formatDiscountPctLabel, orderDiscountPctFromSums } from "@/lib/format-discount-pct";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { orderDetailLineMoney } from "@/lib/order-detail-line-money";
import { cn } from "@/lib/utils";
import { Package } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

function AssortmentRow({
  item,
  orderPct
}: {
  item: OrderItemRow;
  orderPct: number;
}) {
  const qty = parseOrderItemNum(item.qty);
  const money = orderDetailLineMoney(item, orderPct);
  const discLabel = item.is_bonus
    ? "—"
    : formatDiscountPctLabel(money.pct > 0 ? money.pct : null, { empty: "—" });

  return (
    <tr
      className={cn(
        "transition-colors hover:bg-muted/30",
        item.is_bonus && "bg-[var(--salec-color-status-success)]/[0.06]"
      )}
    >
      <td className="px-4 py-3">
        <span className="text-sm font-medium text-foreground">{item.name}</span>
      </td>
      <td className="px-3 py-3 text-right text-sm tabular-nums">
        {formatNumberGrouped(item.price, { maxFractionDigits: 2 })}
      </td>
      <td className="px-3 py-3 text-right text-sm tabular-nums text-muted-foreground">
        {item.is_bonus ? "—" : formatNumberGrouped(blockFromQty(qty), { maxFractionDigits: 0 })}
      </td>
      <td className="px-3 py-3 text-right text-sm tabular-nums">
        {formatNumberGrouped(item.qty, { maxFractionDigits: 3 })}
      </td>
      <td className="px-3 py-3 text-right text-sm tabular-nums text-muted-foreground">
        {item.line_volume_m3 != null && item.line_volume_m3 !== ""
          ? formatNumberGrouped(item.line_volume_m3, { maxFractionDigits: 4 })
          : "—"}
      </td>
      <td className="px-3 py-3 text-right text-sm tabular-nums">{discLabel}</td>
      <td className="px-3 py-3 text-right text-sm tabular-nums">
        {item.is_bonus ? "—" : formatNumberGrouped(money.gross, { maxFractionDigits: 2 })}
      </td>
      <td className="px-3 py-3 text-right text-sm tabular-nums">
        {item.is_bonus ? "—" : formatNumberGrouped(money.discountAmount, { maxFractionDigits: 2 })}
      </td>
      <td className="px-3 py-3 text-right text-sm font-medium tabular-nums">
        {item.is_bonus ? "—" : formatNumberGrouped(money.net, { maxFractionDigits: 2 })}
      </td>
    </tr>
  );
}

/** Kategoriya tablari + shablon ustunlari (gross / skidka / net). */
export function OrderDetailAssortmentPanel({ data }: { data: OrderDetailRow }) {
  const groups = useMemo(() => groupItemsByCategory(data.items), [data.items]);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  useEffect(() => {
    if (groups.length === 0) {
      setActiveKey(null);
      return;
    }
    setActiveKey((prev) => (prev && groups.some((g) => g.key === prev) ? prev : groups[0]!.key));
  }, [groups]);

  const activeGroup = groups.find((g) => g.key === activeKey) ?? groups[0];
  const orderPct = orderDiscountPctFromSums(data.total_sum, data.discount_sum) ?? 0;
  const activeItems = activeGroup?.items ?? [];
  const totals = computeItemTotals(activeItems);
  const moneyTotals = activeItems.reduce(
    (acc, it) => {
      const m = orderDetailLineMoney(it, orderPct);
      acc.gross += m.gross;
      acc.disc += m.discountAmount;
      acc.net += m.net;
      return acc;
    },
    { gross: 0, disc: 0, net: 0 }
  );

  if (data.items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
        Товары отсутствуют
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-muted/30 px-4 py-3">
        <div className="flex size-5 items-center justify-center rounded-full bg-amber-400">
          <Package className="size-3 text-white" aria-hidden />
        </div>
        <div role="tablist" aria-label="Категории товаров" className="flex flex-wrap gap-2">
          {groups.map((g) => {
            const active = g.key === activeGroup?.key;
            return (
              <button
                key={g.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-amber-500 text-white shadow-sm"
                    : "bg-amber-100 text-amber-900 hover:bg-amber-200/80 dark:bg-amber-950/40 dark:text-amber-100"
                )}
                onClick={() => setActiveKey(g.key)}
              >
                {g.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px]">
          <thead>
            <tr className="bg-muted/40">
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Ассортимент
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Цена
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Блок
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Количество
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Объем
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Скидка
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Общая сумма без скидки
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Сумма скидки
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Общая сумма со скидкой
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {activeItems.map((i) => (
              <AssortmentRow key={i.id} item={i} orderPct={orderPct} />
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-muted/40">
              <td className="px-4 py-4 text-sm font-semibold text-foreground">Итого</td>
              <td className="px-3 py-4" />
              <td className="px-3 py-4" />
              <td className="px-3 py-4 text-right text-sm font-semibold tabular-nums">
                {formatNumberGrouped(String(totals.qty), { maxFractionDigits: 3 })}
              </td>
              <td className="px-3 py-4 text-right text-sm font-medium tabular-nums">
                {totals.volume > 0
                  ? formatNumberGrouped(String(totals.volume), { maxFractionDigits: 4 })
                  : "—"}
              </td>
              <td className="px-3 py-4 text-right text-sm font-medium tabular-nums">
                {formatDiscountPctLabel(orderPct > 0 ? orderPct : null, { empty: "0.00%" }) ??
                  "0.00%"}
              </td>
              <td className="px-3 py-4 text-right text-sm font-semibold tabular-nums">
                {formatNumberGrouped(moneyTotals.gross, { maxFractionDigits: 2 })} So&apos;m
              </td>
              <td className="px-3 py-4 text-right text-sm font-semibold tabular-nums">
                {formatNumberGrouped(moneyTotals.disc, { maxFractionDigits: 2 })}
              </td>
              <td className="px-3 py-4 text-right text-sm font-semibold tabular-nums">
                {formatNumberGrouped(moneyTotals.net, { maxFractionDigits: 2 })} So&apos;m
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
