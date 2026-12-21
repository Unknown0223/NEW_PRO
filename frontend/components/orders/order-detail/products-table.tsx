"use client";

import type { OrderDetailRow } from "@/components/orders/order-detail-view";
import { availableOrderQty } from "@/components/orders/order-create/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { catalogPickerTitle } from "@/lib/person-display";
import { cn } from "@/lib/utils";
import { OrderDetailAssortmentPanel } from "./order-detail-assortment-panel";
import { OrderDetailCard } from "./info-row";

type Line = { key: string; productId: string; qty: string };

type ProductOption = { id: number; sku: string; name: string };

type StockRow = { qty: string; reserved_qty: string };

export function OrderProductsTable({
  data,
  canEditOrderLines,
  isOperatorHint,
  editingLines,
  onStartEdit,
  lines,
  products,
  loadingProducts,
  stockByProduct,
  loadingStock,
  originalQtyByProduct,
  editError,
  patchPending,
  onUpdateLine,
  onAddLine,
  onRemoveLine,
  onSave,
  onCancel,
  itemAggregates: _itemAggregates
}: {
  data: OrderDetailRow;
  canEditOrderLines: boolean;
  isOperatorHint: boolean;
  editingLines: boolean;
  onStartEdit: () => void;
  lines: Line[];
  products: ProductOption[];
  loadingProducts: boolean;
  stockByProduct: Map<number, StockRow>;
  loadingStock: boolean;
  /** Joriy zakazdagi (saqlangan) miqdor — tahrirda «mavjud»ga qo‘shiladi. */
  originalQtyByProduct: Map<number, number>;
  editError: string | null;
  patchPending: boolean;
  onUpdateLine: (key: string, patch: Partial<Pick<Line, "productId" | "qty">>) => void;
  onAddLine: () => void;
  onRemoveLine: (key: string) => void;
  onSave: () => void;
  onCancel: () => void;
  itemAggregates: {
    vol: number;
    weightedDiscountPct: string | null;
  };
}) {
  function maxQtyForProduct(productId: number): number {
    if (!Number.isFinite(productId) || productId < 1) return 0;
    const free = availableOrderQty(stockByProduct.get(productId));
    const credit = originalQtyByProduct.get(productId) ?? 0;
    return Math.max(0, free + credit);
  }

  return (
    <OrderDetailCard
      title="Товары"
      action={
        canEditOrderLines && !editingLines ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-9 text-xs"
            onClick={onStartEdit}
          >
            Редактировать
          </Button>
        ) : null
      }
    >
      {isOperatorHint ? (
        <p className="mb-4 text-xs text-amber-800 dark:text-amber-200/90">
          Оператору редактирование строк недоступно. Нужно право «Заказы → редактирование».
        </p>
      ) : !canEditOrderLines && !editingLines ? (
        <p className="mb-4 text-xs text-muted-foreground">
          Редактирование доступно для статуса «Новый» при праве «Изменение состава» — через форму
          «Создать заказ». Клиент и агент не меняются.
        </p>
      ) : null}

      {canEditOrderLines && editingLines ? (
        <div className="mb-4 space-y-2 rounded-lg border border-border bg-muted/20 p-3">
          <p className="text-xs text-muted-foreground">
            Как при создании заказа: меняйте только состав и количество. Клиент, агент, склад,
            консигнация и тип цены зафиксированы.
          </p>
          {editError ? (
            <p className="text-xs text-destructive" role="alert">
              {editError}
            </p>
          ) : null}
          {loadingProducts || loadingStock ? (
            <p className="text-xs text-muted-foreground">Загрузка товаров и остатков…</p>
          ) : null}
          <div className="overflow-x-auto rounded-md border border-border bg-card">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Товар</th>
                  <th className="w-28 px-3 py-2 text-right font-medium">Доступно</th>
                  <th className="w-28 px-3 py-2 font-medium">Количество</th>
                  <th className="w-24 px-3 py-2 text-right font-medium">Действия</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const pid = Number.parseInt(line.productId, 10);
                  const maxQ = Number.isFinite(pid) ? maxQtyForProduct(pid) : 0;
                  const q = Number.parseFloat(line.qty.replace(",", "."));
                  const over =
                    Number.isFinite(pid) &&
                    pid > 0 &&
                    Number.isFinite(q) &&
                    q > 0 &&
                    q > maxQ + 1e-9;
                  return (
                    <tr key={line.key} className="border-b border-border/60 last:border-0">
                      <td className="px-3 py-2">
                        <select
                          className="h-9 w-full max-w-xl rounded-md border border-input bg-background px-2 text-xs"
                          value={line.productId}
                          onChange={(e) => onUpdateLine(line.key, { productId: e.target.value })}
                          disabled={patchPending || loadingProducts}
                        >
                          <option value="">— выберите —</option>
                          {products.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                              {catalogPickerTitle(p.name) || p.sku}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                        {Number.isFinite(pid) && pid > 0
                          ? formatNumberGrouped(maxQ, { maxFractionDigits: 3 })
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {over ? (
                          <span className="mb-0.5 block text-[11px] font-semibold text-destructive">
                            Макс: {formatNumberGrouped(maxQ, { maxFractionDigits: 3 })}
                          </span>
                        ) : null}
                        <Input
                          type="number"
                          min={0.001}
                          step="any"
                          className={cn("h-9 text-xs", over && "border-destructive")}
                          value={line.qty}
                          onChange={(e) => onUpdateLine(line.key, { qty: e.target.value })}
                          disabled={patchPending}
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 text-xs"
                          disabled={patchPending || lines.length <= 1}
                          onClick={() => onRemoveLine(line.key)}
                        >
                          Удалить
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              onClick={onAddLine}
              disabled={patchPending}
            >
              + Строка
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 bg-[var(--salec-color-action-primary)] text-xs hover:bg-[var(--salec-color-action-primary-hover)]"
              disabled={patchPending || loadingProducts || loadingStock}
              onClick={onSave}
            >
              {patchPending ? "Сохранение…" : "Сохранить"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              disabled={patchPending}
              onClick={onCancel}
            >
              Отмена
            </Button>
          </div>
        </div>
      ) : null}

      {!editingLines ? <OrderDetailAssortmentPanel data={data} /> : null}
    </OrderDetailCard>
  );
}
