"use client";

import { Fragment } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatNumberGrouped } from "@/lib/format-numbers";
import type { PolkiLinesTableProps, PolkiPairRowModel } from "./types";
import { POLKI_TABLE_COLS } from "./constants";
import { PolkiReturnLineRow } from "./polki-return-line-row";

export function PolkiReturnLinesTable({
  canShowPolkiGrid,
  isPolkiByOrder,
  isPolkiFree,
  groupLinesByOrder = true,
  polkiLoading,
  polkiError,
  polkiSuccess,
  polkiRowsAllLength,
  polkiOrderGroups,
  polkiTotalQty,
  setPolkiTotalQty,
  polkiBonusGoodsQty = {},
  polkiBonusCashQty = {},
  setPolkiBonusSplit,
  mutationPending,
  polkiTotalReturnQtySum,
  polkiVolumeM3,
  polkiEstimatedSum,
  polkiDebtHintSum,
  polkiExpandedOrderId = null,
  setPolkiExpandedOrderId,
  polkiPeresortByPairKey = {},
  setPolkiPeresortByPairKey,
  polkiPeresortOptionsByProductId,
  polkiAutoBonusExplicitByPairKey = {},
  polkiAutoBonusDebtByPairKey = {},
  polkiAutoBonusPreviewLinesByProductId,
  polkiAutoBonusPreviewPending = false,
  polkiAutoBonusPreviewError = false,
  polkiBonusCalcMode = "auto",
  polkiSnapshotBonus = false,
  polkiPaidQty = {},
  setPolkiPaidQty,
  polkiBonusQty = {},
  setPolkiBonusQty,
  polkiCatalogProducts = []
}: PolkiLinesTableProps) {
  const polkiUsesAutoBonus = (isPolkiFree || isPolkiByOrder) && !polkiSnapshotBonus;
  const tableColCount = groupLinesByOrder ? POLKI_TABLE_COLS : POLKI_TABLE_COLS - 1;
  const flatRowCount = polkiOrderGroups.reduce((a, g) => a + g.rows.length, 0);

  const toggleOrderGroup = (orderId: number) => {
    if (!setPolkiExpandedOrderId) return;
    setPolkiExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  return (
    <div className="overflow-hidden rounded-lg border border-[color-mix(in_srgb,var(--salec-color-action-primary)_20%,transparent)] bg-card shadow-sm dark:border-[color-mix(in_srgb,var(--salec-color-action-primary)_35%,transparent)]">
      <div className="max-h-[min(75vh,920px)] min-h-[220px] overflow-auto">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead className="app-table-thead sticky top-0 z-[1] backdrop-blur-sm">
            <tr className="text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {groupLinesByOrder ? <th className="min-w-[5rem] px-2 py-1.5">Заказ</th> : null}
              <th className="min-w-[9rem] px-2 py-1.5">Товар</th>
              <th
                className="min-w-[13rem] px-2 py-1.5"
                title={
                  polkiUsesAutoBonus
                    ? "Введите «всего к возврату» по строке (не больше «макс. всего»). Система разделит оплату и бонус по заказу; недостающий бонус — долг на баланс клиента."
                    : "Введите общее количество по строке (не больше «макс. всего» по заказу)."
                }
              >
                {polkiSnapshotBonus ? "Савдо · қўлда" : "Дата · всего к возврату"}
              </th>
              <th
                className="min-w-[18rem] px-2 py-1.5"
                title="Бонус на склад, пересорт или сумма на баланс клиента"
              >
                {polkiSnapshotBonus ? "Бонус · маҳсулот" : "Бонус / баланс"}
              </th>
              <th className="min-w-[3.5rem] px-2 py-1.5 text-right">m³</th>
            </tr>
          </thead>
          <tbody>
            {!canShowPolkiGrid ? (
              <tr>
                <td
                  colSpan={tableColCount}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Выберите клиента
                  {isPolkiByOrder ? " и отметьте заказы справа" : ""}.
                </td>
              </tr>
            ) : null}
            {canShowPolkiGrid && polkiLoading ? (
              <tr>
                <td
                  colSpan={tableColCount}
                  className="px-3 py-8 text-center text-sm text-muted-foreground"
                >
                  Загрузка контекста возврата…
                </td>
              </tr>
            ) : null}
            {canShowPolkiGrid && polkiError ? (
              <tr>
                <td
                  colSpan={tableColCount}
                  className="px-3 py-8 text-center text-sm text-destructive"
                >
                  Не удалось загрузить данные. Проверьте параметры и попробуйте снова.
                </td>
              </tr>
            ) : null}
            {canShowPolkiGrid && polkiSuccess && polkiRowsAllLength === 0 ? (
              <tr>
                <td
                  colSpan={tableColCount}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Нет позиций для возврата. Проверьте доставленные заказы клиента или снимите фильтр категории.
                </td>
              </tr>
            ) : null}
            {canShowPolkiGrid && polkiSuccess && polkiRowsAllLength > 0
              ? polkiOrderGroups.map((g) => {
                  const isOpen = groupLinesByOrder ? polkiExpandedOrderId === g.orderId : true;
                  const renderRow = (r: PolkiPairRowModel) => (
                    <PolkiReturnLineRow
                      key={r.pair_key}
                      r={r}
                      orderDate={g.orderDate}
                      groupLinesByOrder={groupLinesByOrder}
                      isPolkiByOrder={isPolkiByOrder}
                      polkiUsesAutoBonus={polkiUsesAutoBonus}
                      polkiSnapshotBonus={polkiSnapshotBonus}
                      polkiTotalQty={polkiTotalQty}
                      setPolkiTotalQty={setPolkiTotalQty}
                      polkiPaidQty={polkiPaidQty}
                      setPolkiPaidQty={setPolkiPaidQty}
                      polkiBonusQty={polkiBonusQty}
                      setPolkiBonusQty={setPolkiBonusQty}
                      polkiCatalogProducts={polkiCatalogProducts}
                      polkiPeresortByPairKey={polkiPeresortByPairKey}
                      setPolkiPeresortByPairKey={setPolkiPeresortByPairKey}
                      polkiPeresortOptionsByProductId={polkiPeresortOptionsByProductId}
                      polkiAutoBonusExplicitByPairKey={polkiAutoBonusExplicitByPairKey}
                      polkiAutoBonusDebtByPairKey={polkiAutoBonusDebtByPairKey}
                      polkiAutoBonusPreviewLinesByProductId={polkiAutoBonusPreviewLinesByProductId}
                      polkiAutoBonusPreviewPending={polkiAutoBonusPreviewPending}
                      polkiAutoBonusPreviewError={polkiAutoBonusPreviewError}
                      polkiBonusGoodsQty={polkiBonusGoodsQty}
                      polkiBonusCashQty={polkiBonusCashQty}
                      setPolkiBonusSplit={setPolkiBonusSplit}
                      polkiBonusCalcMode={polkiBonusCalcMode}
                      mutationPending={mutationPending}
                    />
                  );

                  return (
                    <Fragment key={groupLinesByOrder ? g.orderId : "flat"}>
                      {groupLinesByOrder ? (
                        <tr
                          role="button"
                          tabIndex={0}
                          aria-expanded={isOpen}
                          className={cn(
                            "border-b border-[color-mix(in_srgb,var(--salec-color-action-primary)_20%,transparent)] bg-[var(--salec-color-soft-success)]/10 dark:bg-[var(--salec-color-soft-success)]/25",
                            "cursor-pointer select-none transition-colors hover:bg-[var(--salec-color-soft-success)]/20 dark:hover:bg-[var(--salec-color-soft-success)]/40"
                          )}
                          onClick={() => toggleOrderGroup(g.orderId)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleOrderGroup(g.orderId);
                            }
                          }}
                        >
                          <td
                            colSpan={tableColCount}
                            className="px-2 py-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--salec-color-soft-on-success)] dark:text-[var(--salec-color-action-primary)]/90"
                          >
                            <span className="inline-flex items-center gap-2">
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
                              )}
                              <span>
                                Заказ {g.orderNumber} · {g.orderDate || "—"}
                              </span>
                              <span className="font-normal normal-case text-muted-foreground">
                                ({g.rows.length} поз.)
                              </span>
                            </span>
                          </td>
                        </tr>
                      ) : null}
                      {isOpen ? g.rows.map((row) => renderRow(row)) : null}
                    </Fragment>
                  );
                })
              : null}
            {canShowPolkiGrid &&
            polkiSuccess &&
            polkiRowsAllLength > 0 &&
            flatRowCount === 0 ? (
              <tr>
                <td
                  colSpan={tableColCount}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  По поиску ничего не найдено.
                </td>
              </tr>
            ) : null}
          </tbody>
          {canShowPolkiGrid && polkiSuccess && !polkiLoading && flatRowCount > 0 ? (
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/40 font-semibold">
                <td
                  className="px-2 py-2 text-foreground text-sm"
                  colSpan={groupLinesByOrder ? 3 : 2}
                >
                  Итого (на склад, шт · m³ · сумма на баланс)
                </td>
                <td className="px-2 py-2 text-center tabular-nums text-foreground text-sm">
                  {formatNumberGrouped(polkiTotalReturnQtySum, { maxFractionDigits: 0 })}
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-foreground text-sm">
                  {formatNumberGrouped(polkiVolumeM3, { maxFractionDigits: 4 })}
                  <span className="ml-3 inline-block tabular-nums text-[var(--salec-color-soft-on-success)] dark:text-[var(--salec-color-action-primary)]">
                    {polkiEstimatedSum > 0
                      ? formatNumberGrouped(polkiEstimatedSum, { maxFractionDigits: 0 })
                      : "—"}
                  </span>
                </td>
              </tr>
              {polkiDebtHintSum > 0 ? (
                <tr className="border-t border-border bg-amber-500/10 text-[11px] text-amber-950 dark:text-amber-100">
                  <td colSpan={tableColCount} className="px-2 py-1.5 font-medium">
                    {isPolkiFree ? (
                      <>
                        Долг бонус (на баланс при оформлении):{" "}
                        <span className="tabular-nums">
                          {formatNumberGrouped(polkiDebtHintSum, { maxFractionDigits: 0 })}
                        </span>{" "}
                        сум
                      </>
                    ) : (
                      <>
                        Суммарно «к долгу» по бонусу (компенсация меньше расчёта):{" "}
                        <span className="tabular-nums">
                          {formatNumberGrouped(polkiDebtHintSum, { maxFractionDigits: 0 })}
                        </span>{" "}
                        — оформите в карточке клиента / оплатах при необходимости.
                      </>
                    )}
                  </td>
                </tr>
              ) : null}
            </tfoot>
          ) : null}
        </table>
      </div>
    </div>
  );
}
