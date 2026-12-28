"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, FileSpreadsheet, ListOrdered, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatNumberGrouped } from "@/lib/format-numbers";
import { TableColumnSettingsDialog } from "@/components/data-table/table-column-settings-dialog";
import { AGENT_COLUMNS, agentSortValue, cmpValues, money, type AgentColId, type AgentRow } from "./types";

function filterAgents(rows: AgentRow[], search: string): AgentRow[] {
  const q = search.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) => r.agent_name.toLowerCase().includes(q) || r.agent_code.toLowerCase().includes(q) || String(r.akb).includes(q) || String(r.okb).includes(q));
}

function cellText(r: AgentRow, col: string): string {
  switch (col) {
    case "agent": return r.agent_name;
    case "akb": return String(r.akb);
    case "okb": return String(r.okb);
    case "akb_percent": return formatNumberGrouped(r.akb_percent, { maxFractionDigits: 2 });
    case "qty": return money(r.qty);
    case "volume": return money(r.volume);
    default: return money(r.amount);
  }
}

export function AgentsTablePanel({ rows: allRows, loading, canExport, exporting, onExport }: { rows: AgentRow[]; loading: boolean; canExport: boolean; exporting: boolean; onExport: () => void }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [order, setOrder] = useState<string[]>(AGENT_COLUMNS.map((c) => c.id));
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<AgentColId>("amount");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const filtered = useMemo(
    () => [...filterAgents(allRows, search)].sort((a, b) => cmpValues(agentSortValue(a, sortBy), agentSortValue(b, sortBy), sortDir)),
    [allRows, search, sortBy, sortDir]
  );
  const cols = order.filter((id) => !hidden.has(id));
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const curPage = Math.min(page, totalPages);
  const paged = filtered.slice((curPage - 1) * limit, curPage * limit);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
            <ListOrdered className="mr-1 h-4 w-4" />
            Колонки
          </Button>
          <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={String(limit)} onChange={(e) => { setLimit(Number.parseInt(e.target.value, 10) || 10); setPage(1); }}>
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <div className="relative min-w-[180px] flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-9 pl-8 text-sm" placeholder="Поиск в таблице агентов" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
        </div>
        {canExport ? (
          <Button variant="outline" size="sm" onClick={onExport} disabled={exporting || allRows.length === 0}>
            <FileSpreadsheet className="mr-1 h-4 w-4" />
            Excel (по агентам)
          </Button>
        ) : null}
      </div>
      <div className="overflow-auto">
        <table className="w-full min-w-[900px] text-xs">
          <thead className="app-table-thead">
            <tr>
              {cols.map((colId) => (
                <th key={colId} className={cn("px-2 py-2", colId === "agent" ? "text-left" : "text-right")}>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    onClick={() => {
                      const id = colId as AgentColId;
                      if (sortBy === id) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                      else {
                        setSortBy(id);
                        setSortDir(id === "agent" ? "asc" : "desc");
                      }
                    }}
                  >
                    {AGENT_COLUMNS.find((c) => c.id === colId)?.label ?? colId}
                    {sortBy === colId ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.map((r, idx) => (
              <tr key={`${r.agent_id ?? 0}-${idx}`} className="border-t">
                {cols.map((colId) => (
                  <td key={`${idx}-${colId}`} className={cn("px-2 py-2", colId !== "agent" && "text-right tabular-nums")}>{cellText(r, colId)}</td>
                ))}
              </tr>
            ))}
            {!loading && paged.length === 0 ? (
              <tr><td colSpan={Math.max(1, cols.length)} className="px-3 py-4 text-muted-foreground">Нет данных</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t px-3 py-2 text-xs">
        <span className="text-muted-foreground">Показано {paged.length} / {filtered.length}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={curPage <= 1} onClick={() => setPage(Math.max(1, curPage - 1))}>Назад</Button>
          <span>{curPage} / {totalPages}</span>
          <Button variant="outline" size="sm" disabled={curPage >= totalPages} onClick={() => setPage(Math.min(totalPages, curPage + 1))}>Вперёд</Button>
        </div>
      </div>
      <TableColumnSettingsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Колонки: По агентам"
        description="Настройка видимых столбцов и порядка для таблицы агентов."
        columns={AGENT_COLUMNS}
        columnOrder={order}
        hiddenColumnIds={hidden}
        onSave={(next) => {
          setOrder(next.columnOrder);
          setHidden(new Set(next.hiddenColumnIds));
        }}
        onReset={() => {
          setOrder(AGENT_COLUMNS.map((c) => c.id));
          setHidden(new Set());
        }}
      />
    </>
  );
}
