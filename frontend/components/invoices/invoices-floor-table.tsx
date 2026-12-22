"use client";

import { InvoicesOrderSummaryModal } from "@/components/invoices/invoices-order-summary-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { invoiceStatusLabel } from "@/lib/invoices-list";
import {
  groupInvoiceFloorRows,
  INVOICE_FLOOR_GROUP_OPTIONS,
  type InvoiceFloorGroupBy,
  type InvoiceFloorRow
} from "@/lib/invoices-sklad-view";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

type SelectionApi = {
  selectedIds: number[];
  isSelected: (id: number) => boolean;
  toggle: (id: number) => void;
  toggleAllOnPage: () => void;
  allOnPageSelected: boolean;
  someOnPageSelected: boolean;
};

type Props = {
  rows: InvoiceFloorRow[];
  total: number;
  emptyText: string;
  hideClient: boolean;
  selection: SelectionApi;
  statusBadgeClass: (status: string) => string;
  searchDraft: string;
  onSearchDraft: (v: string) => void;
  onSearchCommit: () => void;
  /** shipment: created; assembly: invoice time */
  timeMode?: "created" | "invoice";
};

export function InvoicesFloorTable({
  rows,
  total,
  emptyText,
  hideClient,
  selection,
  statusBadgeClass,
  searchDraft,
  onSearchDraft,
  onSearchCommit,
  timeMode = "invoice"
}: Props) {
  const [groupBy, setGroupBy] = useState<InvoiceFloorGroupBy>(
    hideClient ? "expeditor" : "none"
  );
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [modalOrder, setModalOrder] = useState<InvoiceFloorRow | null>(null);
  const [modalGroup, setModalGroup] = useState<{ label: string; rows: InvoiceFloorRow[] } | null>(
    null
  );

  const groups = useMemo(() => groupInvoiceFloorRows(rows, groupBy), [rows, groupBy]);

  const openOrder = (row: InvoiceFloorRow, groupRows?: InvoiceFloorRow[], groupLabel?: string) => {
    setModalOrder(row);
    if (groupRows && groupRows.length > 1 && groupLabel) {
      setModalGroup({ label: groupLabel, rows: groupRows });
    } else {
      setModalGroup(null);
    }
  };

  const toggleCollapse = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchDraft}
              onChange={(e) => onSearchDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSearchCommit();
              }}
              placeholder="Поиск № / экспедитор"
              className="h-8 w-[200px] pl-7 text-xs"
            />
          </div>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onSearchCommit}>
            Поиск
          </Button>
          <div className="flex flex-wrap gap-1">
            {INVOICE_FLOOR_GROUP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGroupBy(opt.id)}
                className={cn(
                  "h-8 rounded-md border px-2 text-[11px] font-medium transition-colors",
                  groupBy === opt.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input bg-background text-muted-foreground hover:bg-muted/60"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="text-xs text-muted-foreground">Всего: {total}</div>
      </div>

      <table className="w-full min-w-[920px] border-collapse text-sm">
        <thead className="app-table-thead text-left">
          <tr>
            <th className="w-10 px-2 py-2">
              <input
                type="checkbox"
                aria-label="Выбрать все на странице"
                checked={selection.allOnPageSelected}
                ref={(el) => {
                  if (el) el.indeterminate = selection.someOnPageSelected && !selection.allOnPageSelected;
                }}
                onChange={selection.toggleAllOnPage}
              />
            </th>
            <th className="px-3 py-2">№ накладной</th>
            {!hideClient ? <th className="px-3 py-2">Клиент</th> : null}
            <th className="px-3 py-2">Склад</th>
            <th className="px-3 py-2">Блок</th>
            <th className="px-3 py-2">Грузчик</th>
            <th className="px-3 py-2">Экспедитор</th>
            <th className="px-3 py-2">Направление</th>
            <th className="px-3 py-2">
              {timeMode === "created" ? "Создано" : "Время"}
            </th>
            <th className="px-3 py-2 text-right">Кол-во</th>
            <th className="px-3 py-2">Статус</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => {
            const showHeader = groupBy !== "none";
            const isCollapsed = showHeader && collapsed.has(g.key);
            return (
              <Fragment key={g.key || "flat"}>
                {showHeader ? (
                  <tr className="border-b border-border bg-muted/40">
                    <td colSpan={hideClient ? 10 : 11} className="px-3 py-2">
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium"
                        onClick={() => toggleCollapse(g.key)}
                      >
                        <span>
                          {g.label}{" "}
                          <span className="font-normal text-muted-foreground">
                            · {g.docs} док. · {g.qty.toFixed(3)}
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {isCollapsed ? "развернуть" : "свернуть"}
                        </span>
                      </button>
                    </td>
                  </tr>
                ) : null}
                {!isCollapsed
                  ? g.rows.map((r) => (
                      <tr key={r.id} className="border-b border-border last:border-0">
                        <td className="px-2 py-2">
                          <input
                            type="checkbox"
                            aria-label={`Выбрать ${r.number}`}
                            checked={selection.isSelected(r.id)}
                            onChange={() => selection.toggle(r.id)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            className="font-mono text-xs font-medium text-primary underline-offset-2 hover:underline"
                            onClick={() => openOrder(r, g.rows, g.label || undefined)}
                          >
                            {r.number}
                          </button>
                        </td>
                        {!hideClient ? (
                          <td className="px-3 py-2">{r.client_name ?? "—"}</td>
                        ) : null}
                        <td className="px-3 py-2">{r.warehouse_name ?? "—"}</td>
                        <td className="px-3 py-2">{r.warehouse_block_name ?? "—"}</td>
                        <td className="px-3 py-2">{r.gruzchik_display ?? "—"}</td>
                        <td className="px-3 py-2">{r.expeditor_display ?? "—"}</td>
                        <td className="px-3 py-2">
                          {r.agent_trade_direction ?? r.region ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {(() => {
                            const raw =
                              timeMode === "created" ? r.created_at : r.created_at ?? r.shipped_at;
                            return raw ? new Date(raw).toLocaleString() : "—";
                          })()}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{r.qty}</td>
                        <td className="px-3 py-2">
                          <span className={`rounded px-2 py-1 text-xs ${statusBadgeClass(r.status)}`}>
                            {invoiceStatusLabel(r.status)}
                          </span>
                        </td>
                      </tr>
                    ))
                  : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : null}

      <InvoicesOrderSummaryModal
        open={Boolean(modalOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setModalOrder(null);
            setModalGroup(null);
          }
        }}
        order={modalOrder}
        groupLabel={modalGroup?.label}
        groupRows={modalGroup?.rows}
        hideClient={hideClient}
      />
    </div>
  );
}
