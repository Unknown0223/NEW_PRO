"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, FileSpreadsheet, ListOrdered, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { TableColumnSettingsDialog } from "@/components/data-table/table-column-settings-dialog";
import { CLIENT_COLUMNS, CS2_CLIENT_DEFAULT_HIDDEN_IDS, clientColumnLabel, clientSortValue, cmpValues, formatDate, money, type ClientColId, type ClientRow } from "./types";

const NUM_COLS = new Set<string>(["amount", "qty", "volume"]);

export function filterClients(rows: ClientRow[], search: string): ClientRow[] {
  const q = search.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter(
    (r) =>
      String(r.client_id).includes(q) ||
      r.client_name.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.agent_name.toLowerCase().includes(q) ||
      r.territory.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      (r.address ?? "").toLowerCase().includes(q) ||
      (r.firm_name ?? "").toLowerCase().includes(q)
  );
}

function dashText(v: string | undefined): string {
  const t = (v ?? "").trim();
  return t === "" ? "—" : t;
}

function cellText(r: ClientRow, col: string): string {
  switch (col) {
    case "client_id": return String(r.client_id);
    case "firm_name": return dashText(r.firm_name);
    case "phone": return dashText(r.phone);
    case "address": return dashText(r.address);
    case "created_at": return formatDate(r.created_at);
    case "category": return r.category || "—";
    case "amount": return money(r.amount);
    case "qty": return money(r.qty);
    case "volume": return money(r.volume);
    case "agent": return r.agent_name || "—";
    default: return r.territory;
  }
}

type Props = {
  rows: ClientRow[];
  loading: boolean;
  total: number;
  totalAmount: string | number;
  page: number;
  limit: number;
  selected: Set<number>;
  canExport: boolean;
  exporting: boolean;
  search: string;
  onSearch: (v: string) => void;
  onToggle: (id: number) => void;
  onTogglePage: (checked: boolean, visibleRows: ClientRow[]) => void;
  onLimit: (limit: number) => void;
  onPage: (page: number) => void;
  onExport: () => void;
};

export function ClientsTablePanel(p: Props) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [order, setOrder] = useState<string[]>(CLIENT_COLUMNS.map((c) => c.id));
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(CS2_CLIENT_DEFAULT_HIDDEN_IDS));
  const [sortBy, setSortBy] = useState<ClientColId>("amount");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const rows = useMemo(
    () => [...filterClients(p.rows, p.search)].sort((a, b) => cmpValues(clientSortValue(a, sortBy), clientSortValue(b, sortBy), sortDir)),
    [p.rows, p.search, sortBy, sortDir]
  );
  const cols = order.filter((id) => !hidden.has(id));
  const totalPages = Math.max(1, Math.ceil(p.total / p.limit));
  const allSelected = rows.length > 0 && rows.every((r) => p.selected.has(r.client_id));
  const someSelected = !allSelected && rows.some((r) => p.selected.has(r.client_id));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
            <ListOrdered className="mr-1 h-4 w-4" />
            Колонки
          </Button>
          <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={String(p.limit)} onChange={(e) => p.onLimit(Number.parseInt(e.target.value, 10) || 50)}>
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <div className="relative min-w-[180px] flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-9 pl-8 text-sm" placeholder="Поиск в таблице клиентов" value={p.search} onChange={(e) => p.onSearch(e.target.value)} />
          </div>
        </div>
        {p.canExport ? (
          <Button variant="outline" size="sm" onClick={p.onExport} disabled={p.exporting || p.rows.length === 0}>
            <FileSpreadsheet className="mr-1 h-4 w-4" />
            Excel (клиенты)
          </Button>
        ) : null}
      </div>
      <div className="overflow-auto">
        <table className="w-full min-w-[1050px] text-xs">
          <thead className="app-table-thead">
            <tr>
              <th className="w-8 px-2 py-2">
                <input
                  type="checkbox"
                  className="accent-primary"
                  aria-label="Выбрать все на странице"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected;
                  }}
                  onChange={(e) => p.onTogglePage(e.target.checked, rows)}
                />
              </th>
              {cols.map((colId) => (
                <th key={colId} className={cn("px-2 py-2", NUM_COLS.has(colId) ? "text-right" : "text-left")}>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    onClick={() => {
                      const id = colId as ClientColId;
                      if (sortBy === id) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                      else {
                        setSortBy(id);
                        setSortDir(NUM_COLS.has(id) ? "desc" : "asc");
                      }
                    }}
                  >
                    {clientColumnLabel(colId)}
                    {sortBy === colId ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.client_id} className="border-t">
                <td className="px-2 py-2">
                  <input type="checkbox" className="accent-primary" aria-label={`Выбрать ${r.client_name}`} checked={p.selected.has(r.client_id)} onChange={() => p.onToggle(r.client_id)} />
                </td>
                {cols.map((colId) => (
                  <td key={`${r.client_id}-${colId}`} className={cn("px-2 py-2", NUM_COLS.has(colId) && "text-right tabular-nums")}>
                    {colId === "client_name" ? <Link className="text-sky-700 hover:underline" href={`/clients/${r.client_id}`}>{r.client_name}</Link> : cellText(r, colId)}
                  </td>
                ))}
              </tr>
            ))}
            {!p.loading && rows.length === 0 ? (
              <tr><td colSpan={Math.max(1, cols.length) + 1} className="px-3 py-4 text-muted-foreground">Нет данных</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t px-3 py-2 text-xs">
        <span className="text-muted-foreground">Показано {rows.length} / {p.total}</span>
        <div className="flex items-center gap-2">
          <span>Σ {money(p.totalAmount)}</span>
          <Button variant="outline" size="sm" disabled={p.page <= 1} onClick={() => p.onPage(Math.max(1, p.page - 1))}>Назад</Button>
          <span>{p.page} / {totalPages}</span>
          <Button variant="outline" size="sm" disabled={p.page >= totalPages} onClick={() => p.onPage(Math.min(totalPages, p.page + 1))}>Вперёд</Button>
        </div>
      </div>
      <TableColumnSettingsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Колонки: Клиенты"
        description="Настройка видимых столбцов и порядка для таблицы клиентов."
        columns={CLIENT_COLUMNS}
        columnOrder={order}
        hiddenColumnIds={hidden}
        onSave={(next) => {
          setOrder(next.columnOrder);
          setHidden(new Set(next.hiddenColumnIds));
        }}
        onReset={() => {
          setOrder(CLIENT_COLUMNS.map((c) => c.id));
          setHidden(new Set(CS2_CLIENT_DEFAULT_HIDDEN_IDS));
        }}
      />
    </>
  );
}
