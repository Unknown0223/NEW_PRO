"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DateRangePopover, formatDateRangeButton } from "@/components/ui/date-range-popover";
import { InvoicesFloorTable } from "@/components/invoices/invoices-floor-table";
import { InvoicesNakladnoyBulkBar } from "@/components/invoices/invoices-nakladnoy-bulk-bar";
import { InvoicesPager } from "@/components/invoices/invoices-pager";
import { CalendarDays, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { api } from "@/lib/api";
import { buildInvoiceOrdersQuery, invoiceStatusLabel } from "@/lib/invoices-list";
import { isInvoiceFloorWarehouseRole, type InvoiceFloorRow } from "@/lib/invoices-sklad-view";
import { useDebouncedSearchCommit } from "@/lib/use-debounced-search-commit";
import { useInvoiceRowSelection } from "@/lib/use-invoice-row-selection";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";

type Row = InvoiceFloorRow & { created_at: string };

type ListResponse = { data: Row[]; total: number };

export default function AssemblyInvoicesPage() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const role = useAuthStore((s) => s.role);
  const hydrated = useAuthStoreHydrated();
  const hideClient = isInvoiceFloorWarehouseRole(role);
  const [warehouseDraft, setWarehouseDraft] = useState("all");
  const [statusDraft, setStatusDraft] = useState("picking");
  const [expeditorDraft, setExpeditorDraft] = useState("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [warehouse, setWarehouse] = useState("all");
  const [status, setStatus] = useState("picking");
  const [expeditor, setExpeditor] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  useDebouncedSearchCommit(searchDraft, (v) => {
    setSearch(v);
    setPage(1);
  });
  const [viewMode, setViewMode] = useState<"list" | "summary">("list");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dateRangeOpen, setDateRangeOpen] = useState(false);
  const dateRangeAnchorRef = useRef<HTMLButtonElement>(null);

  const warehousesQ = useQuery({
    queryKey: ["assembly-invoices-warehouses", tenantSlug],
    enabled: Boolean(tenantSlug) && hydrated,
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(`/api/${tenantSlug}/warehouses`);
      return data.data ?? [];
    }
  });

  const expeditorsQ = useQuery({
    queryKey: ["assembly-invoices-expeditors", tenantSlug],
    enabled: Boolean(tenantSlug) && hydrated,
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; fio: string }[] }>(`/api/${tenantSlug}/expeditors`);
      return data.data ?? [];
    }
  });

  const listQ = useQuery({
    queryKey: ["assembly-invoices", tenantSlug, warehouse, status, expeditor, search, dateFrom, dateTo, page, limit],
    enabled: Boolean(tenantSlug) && hydrated,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = buildInvoiceOrdersQuery({ status, warehouse, expeditor, search, dateFrom, dateTo, page, limit });
      const { data } = await api.get<ListResponse>(`/api/${tenantSlug}/orders?${params.toString()}`);
      return { data: data.data ?? [], total: data.total ?? data.data?.length ?? 0 };
    }
  });
  const rows = useMemo(() => listQ.data?.data ?? [], [listQ.data]);
  const total = listQ.data?.total ?? 0;
  const rowIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const selection = useInvoiceRowSelection(rowIds);

  const summaryRows = useMemo(() => {
    const m = new Map<string, { expeditor: string; docs: number; qty: number }>();
    for (const r of rows) {
      const key = (r.expeditor_display ?? "—").trim() || "—";
      const cur = m.get(key) ?? { expeditor: key, docs: 0, qty: 0 };
      cur.docs += 1;
      cur.qty += Number.parseFloat(r.qty) || 0;
      m.set(key, cur);
    }
    return Array.from(m.values()).sort((a, b) => b.docs - a.docs);
  }, [rows]);

  const statusBadgeClass = (v: string) => {
    if (v === "delivered") return "bg-[var(--salec-color-soft-success)] text-[var(--salec-color-status-success)]";
    if (v === "picking") return "bg-sky-100 text-sky-700";
    if (v === "delivering") return "bg-blue-100 text-blue-700";
    if (v === "cancelled") return "bg-rose-100 text-rose-700";
    return "bg-muted text-foreground";
  };

  const applyFilters = () => {
    setWarehouse(warehouseDraft);
    setStatus(statusDraft);
    setExpeditor(expeditorDraft);
    setSearch(searchDraft);
    setPage(1);
  };
  const resetFilters = () => {
    setWarehouseDraft("all");
    setStatusDraft("picking");
    setExpeditorDraft("all");
    setSearchDraft("");
    setWarehouse("all");
    setStatus("picking");
    setExpeditor("all");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Сборочные накладные</h1>
      </div>
      <InvoicesNakladnoyBulkBar
        tenantSlug={tenantSlug}
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
      />
      <Card className="border-border/70 shadow-sm">
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={warehouseDraft}
                onChange={(e) => setWarehouseDraft(e.target.value)}
                className="h-8 w-[190px] rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="all">Склад</option>
                {(warehousesQ.data ?? []).map((w) => (
                  <option key={w.id} value={String(w.id)}>{w.name}</option>
                ))}
              </select>
              <select
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value)}
                className="h-8 w-[190px] rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="all">Статус</option>
                {["new", "confirmed", "picking", "delivering", "delivered", "cancelled"].map((s) => (
                  <option key={s} value={s}>{invoiceStatusLabel(s)}</option>
                ))}
              </select>
              <select
                value={expeditorDraft}
                onChange={(e) => setExpeditorDraft(e.target.value)}
                className="h-8 w-[190px] rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="all">Экспедиторы</option>
                {(expeditorsQ.data ?? []).map((ex) => (
                  <option key={ex.id} value={String(ex.id)}>{ex.fio}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                ref={dateRangeAnchorRef}
                type="button"
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-[11px] font-normal hover:bg-muted/60",
                  dateRangeOpen && "bg-primary/10 text-primary"
                )}
                aria-expanded={dateRangeOpen}
                aria-haspopup="dialog"
                onClick={() => setDateRangeOpen((o) => !o)}
              >
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{formatDateRangeButton(dateFrom, dateTo)}</span>
              </button>
              <Button
                size="sm"
                className="h-8 bg-[var(--salec-color-action-primary-hover)] px-3 text-xs text-white hover:bg-[var(--salec-color-action-primary)]"
                onClick={applyFilters}
              >
                Применить
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 px-0"
                aria-label="Сбросить фильтры"
                onClick={resetFilters}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <DateRangePopover
        open={dateRangeOpen}
        onOpenChange={setDateRangeOpen}
        anchorRef={dateRangeAnchorRef}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onApply={({ dateFrom: f, dateTo: t }) => {
          setDateFrom(f);
          setDateTo(t);
          setPage(1);
        }}
      />
      <div className="inline-flex rounded-md border border-border bg-background p-1">
        <button
          type="button"
          className={`rounded px-3 py-1 text-xs ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          onClick={() => setViewMode("list")}
        >
          Список
        </button>
        <button
          type="button"
          className={`rounded px-3 py-1 text-xs ${viewMode === "summary" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          onClick={() => setViewMode("summary")}
        >
          Суммарная по экспедиторам
        </button>
      </div>
      <Card>
        <CardContent className="p-0">
          {listQ.isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Загрузка…</p>
          ) : listQ.isError ? (
            <p className="p-4 text-sm text-rose-600">Не удалось загрузить накладные.</p>
          ) : viewMode === "summary" ? (
            <div className="overflow-x-auto">
              <p className="border-b px-3 py-2 text-xs text-muted-foreground">
                Итоги считаются по накладным текущей страницы ({rows.length} из {total}).
              </p>
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead className="app-table-thead text-left">
                  <tr>
                    <th className="px-3 py-2">Экспедитор</th>
                    <th className="px-3 py-2 text-right">№ накладных</th>
                    <th className="px-3 py-2 text-right">Кол-во</th>
                  </tr>
                </thead>
                <tbody>
                  {summaryRows.map((r) => (
                    <tr key={r.expeditor} className="border-b border-border last:border-0">
                      <td className="px-3 py-2">{r.expeditor}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.docs}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.qty.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {summaryRows.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">Данные не найдены.</p>
              ) : null}
            </div>
          ) : (
            <InvoicesFloorTable
              rows={rows}
              total={total}
              emptyText="Сборочные накладные не найдены."
              hideClient={hideClient}
              selection={selection}
              statusBadgeClass={statusBadgeClass}
              searchDraft={searchDraft}
              onSearchDraft={setSearchDraft}
              onSearchCommit={() => {
                setSearch(searchDraft);
                setPage(1);
              }}
              timeMode="invoice"
            />
          )}
          {!listQ.isLoading && !listQ.isError ? (
            <InvoicesPager
              page={page}
              limit={limit}
              total={total}
              onPageChange={setPage}
              onLimitChange={(n) => {
                setLimit(n);
                setPage(1);
              }}
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
