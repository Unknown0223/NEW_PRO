"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { DateRangePopover, formatDateRangeButton } from "@/components/ui/date-range-popover";
import { InvoicesNakladnoyBulkBar } from "@/components/invoices/invoices-nakladnoy-bulk-bar";
import { InvoicesPager } from "@/components/invoices/invoices-pager";
import { CalendarDays, RotateCcw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { api } from "@/lib/api";
import { buildInvoiceOrdersQuery, invoiceStatusLabel } from "@/lib/invoices-list";
import { useDebouncedSearchCommit } from "@/lib/use-debounced-search-commit";
import { useInvoiceRowSelection } from "@/lib/use-invoice-row-selection";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";

type Row = {
  id: number;
  number: string;
  client_name: string;
  created_at?: string;
  warehouse_name: string | null;
  expeditor_display: string | null;
  status: string;
  shipped_at: string | null;
  delivered_at?: string | null;
  qty: string;
};

type ListResponse = { data: Row[]; total: number };

export default function ShipmentInvoicesPage() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const [warehouseDraft, setWarehouseDraft] = useState("all");
  const [expeditorDraft, setExpeditorDraft] = useState("all");
  const [statusDraft, setStatusDraft] = useState("delivering");
  const [searchDraft, setSearchDraft] = useState("");
  const [warehouse, setWarehouse] = useState("all");
  const [expeditor, setExpeditor] = useState("all");
  const [status, setStatus] = useState("delivering");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  useDebouncedSearchCommit(searchDraft, (v) => {
    setSearch(v);
    setPage(1);
  });
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dateRangeOpen, setDateRangeOpen] = useState(false);
  const dateRangeAnchorRef = useRef<HTMLButtonElement>(null);

  const warehousesQ = useQuery({
    queryKey: ["shipment-invoices-warehouses", tenantSlug],
    enabled: Boolean(tenantSlug) && hydrated,
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; name: string }[] }>(`/api/${tenantSlug}/warehouses`);
      return data.data ?? [];
    }
  });
  const expeditorsQ = useQuery({
    queryKey: ["shipment-invoices-expeditors", tenantSlug],
    enabled: Boolean(tenantSlug) && hydrated,
    queryFn: async () => {
      const { data } = await api.get<{ data: { id: number; fio: string }[] }>(`/api/${tenantSlug}/expeditors`);
      return data.data ?? [];
    }
  });

  const listQ = useQuery({
    queryKey: ["shipment-invoices", tenantSlug, warehouse, expeditor, status, search, dateFrom, dateTo, page, limit],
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

  const statusBadgeClass = (v: string) => {
    if (v === "delivered") return "bg-emerald-100 text-emerald-700";
    if (v === "delivering") return "bg-sky-100 text-sky-700";
    if (v === "confirmed") return "bg-blue-100 text-blue-700";
    if (v === "cancelled") return "bg-rose-100 text-rose-700";
    return "bg-muted text-foreground";
  };

  const applyFilters = () => {
    setWarehouse(warehouseDraft);
    setExpeditor(expeditorDraft);
    setStatus(statusDraft);
    setSearch(searchDraft);
    setPage(1);
  };
  const resetFilters = () => {
    setWarehouseDraft("all");
    setExpeditorDraft("all");
    setStatusDraft("delivering");
    setSearchDraft("");
    setWarehouse("all");
    setExpeditor("all");
    setStatus("delivering");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Отгрузочные накладные</h1>
        <button
          ref={dateRangeAnchorRef}
          type="button"
          className={cn(
            "inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-[11px] hover:bg-muted/60",
            dateRangeOpen && "bg-primary/10 text-primary"
          )}
          aria-expanded={dateRangeOpen}
          aria-haspopup="dialog"
          onClick={() => setDateRangeOpen((o) => !o)}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDateRangeButton(dateFrom, dateTo)}
        </button>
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
                value={expeditorDraft}
                onChange={(e) => setExpeditorDraft(e.target.value)}
                className="h-8 w-[190px] rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="all">Экспедитор</option>
                {(expeditorsQ.data ?? []).map((ex) => (
                  <option key={ex.id} value={String(ex.id)}>{ex.fio}</option>
                ))}
              </select>
              <select
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value)}
                className="h-8 w-[190px] rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="all">Статус</option>
                {["new", "confirmed", "delivering", "delivered", "cancelled"].map((s) => (
                  <option key={s} value={s}>{invoiceStatusLabel(s)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                className="h-8 bg-teal-700 px-3 text-xs text-white hover:bg-teal-800"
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

      <Card>
        <CardContent className="p-0">
          {listQ.isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Загрузка…</p>
          ) : listQ.isError ? (
            <p className="p-4 text-sm text-rose-600">Не удалось загрузить накладные.</p>
          ) : (
            <div className="overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={searchDraft}
                      onChange={(e) => setSearchDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          setSearch(searchDraft);
                          setPage(1);
                        }
                      }}
                      placeholder="Поиск"
                      className="h-8 w-[180px] pl-7 text-xs"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => {
                      setSearch(searchDraft);
                      setPage(1);
                    }}
                  >
                    Поиск
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground">Всего: {total}</div>
              </div>
              <table className="w-full min-w-[980px] border-collapse text-sm">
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
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">Клиент</th>
                    <th className="px-3 py-2">Дата создания</th>
                    <th className="px-3 py-2">Склад</th>
                    <th className="px-3 py-2">Дата отгрузки</th>
                    <th className="px-3 py-2">Экспедитор</th>
                    <th className="px-3 py-2">Дата доставки</th>
                    <th className="px-3 py-2">Статус</th>
                    <th className="px-3 py-2 text-right">Кол-во</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-border last:border-0">
                      <td className="px-2 py-2">
                        <input
                          type="checkbox"
                          aria-label={`Выбрать ${r.number}`}
                          checked={selection.isSelected(r.id)}
                          onChange={() => selection.toggle(r.id)}
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">{r.number}</td>
                      <td className="px-3 py-2">{r.client_name}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{r.created_at ? new Date(r.created_at).toLocaleString() : "—"}</td>
                      <td className="px-3 py-2">{r.warehouse_name ?? "—"}</td>
                      <td className="px-3 py-2">{r.shipped_at ? new Date(r.shipped_at).toLocaleString() : "—"}</td>
                      <td className="px-3 py-2">{r.expeditor_display ?? "—"}</td>
                      <td className="px-3 py-2">{r.delivered_at ? new Date(r.delivered_at).toLocaleString() : "—"}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded px-2 py-1 text-xs ${statusBadgeClass(r.status)}`}>
                          {invoiceStatusLabel(r.status)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">Отгрузочные накладные не найдены.</p>
              ) : null}
            </div>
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
