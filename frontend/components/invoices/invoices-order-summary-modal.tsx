"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { invoiceStatusLabel } from "@/lib/invoices-list";
import type { InvoiceFloorRow } from "@/lib/invoices-sklad-view";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Bitta zakaz — asosiy. */
  order: InvoiceFloorRow | null;
  /** Guruh ichidan ochilganda — umumiy. */
  groupLabel?: string | null;
  groupRows?: InvoiceFloorRow[];
  hideClient?: boolean;
};

export function InvoicesOrderSummaryModal({
  open,
  onOpenChange,
  order,
  groupLabel,
  groupRows,
  hideClient
}: Props) {
  const rows = groupRows && groupRows.length > 0 ? groupRows : order ? [order] : [];
  const qtySum = rows.reduce((s, r) => s + (Number.parseFloat(r.qty) || 0), 0);
  const title =
    groupLabel && groupRows && groupRows.length > 1
      ? `Группа: ${groupLabel}`
      : order
        ? `Накладная № ${order.number}`
        : "Накладная";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/30 p-3">
            <div>
              <div className="text-xs text-muted-foreground">Документов</div>
              <div className="font-semibold tabular-nums">{rows.length}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Кол-во (сумма)</div>
              <div className="font-semibold tabular-nums">{qtySum.toFixed(3)}</div>
            </div>
            {order ? (
              <>
                <div>
                  <div className="text-xs text-muted-foreground">Статус</div>
                  <div>{invoiceStatusLabel(order.status)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Склад</div>
                  <div>{order.warehouse_name ?? "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Блок</div>
                  <div>{order.warehouse_block_name ?? "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Экспедитор</div>
                  <div>{order.expeditor_display ?? "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Грузчик</div>
                  <div>{order.gruzchik_display ?? "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Направление</div>
                  <div>{order.agent_trade_direction ?? order.region ?? "—"}</div>
                </div>
                {!hideClient ? (
                  <div className="col-span-2">
                    <div className="text-xs text-muted-foreground">Клиент</div>
                    <div>{order.client_name ?? "—"}</div>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>

          {rows.length > 1 ? (
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-2 py-1.5">№</th>
                    {!hideClient ? <th className="px-2 py-1.5">Клиент</th> : null}
                    <th className="px-2 py-1.5">Экспедитор</th>
                    <th className="px-2 py-1.5 text-right">Кол-во</th>
                    <th className="px-2 py-1.5">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t border-border">
                      <td className="px-2 py-1.5 font-mono">{r.number}</td>
                      {!hideClient ? <td className="px-2 py-1.5">{r.client_name ?? "—"}</td> : null}
                      <td className="px-2 py-1.5">{r.expeditor_display ?? "—"}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{r.qty}</td>
                      <td className="px-2 py-1.5">{invoiceStatusLabel(r.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
