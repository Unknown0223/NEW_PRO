"use client";
import { PageHeader } from "@/components/dashboard/page-header";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, MapPin } from "lucide-react";
import { api } from "@/lib/api";
import { usePermissions } from "@/lib/use-permissions";
import { STALE } from "@/lib/query-stale";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { monthToDateRange } from "@/components/dashboard/shared/date-ranges";
import { downloadXlsxSheet } from "@/lib/download-xlsx";
import { cn } from "@/lib/utils";
import { buildClientSalesMapHref } from "./client-sales-sdc/build-map-href";
import { CLIENT_TABLE_HEADERS, ClientsTable, clientExportRow } from "./client-sales-sdc/clients-table";
import { SdcFiltersBar } from "./client-sales-sdc/filters-bar";
import { AGENT_HEADERS, AgentsTable, TERRITORY_HEADERS, TerritoryTable, type TerritoryRow } from "./client-sales-sdc/summary-tables";
import { aggregateTerritoryRows, categoryCards, money, pct, pctFromOkb, type Filters, type Report, type SdcDraft } from "./client-sales-sdc/types";

const EMPTY_SELECTION_HINT = "Сначала отметьте клиентов";

export function ClientSalesSdcWorkspace() {
  const router = useRouter();
  const canExport = usePermissions().has("reports.prodazhi_klientov_2.export");
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const { from: from0, to: to0 } = monthToDateRange();
  const [tab, setTab] = useState<"clients" | "territory" | "agents">("clients");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [mapHint, setMapHint] = useState(false);
  const [draft, setDraft] = useState<SdcDraft>({
    date_type: "order_date",
    from: from0,
    to: to0,
    statuses: [],
    category_ids: [],
    product_ids: [],
    product_group_ids: [],
    segment_ids: [],
    day_visit_iso: [],
    agent_ids: [],
    supervisor_ids: [],
    price_types: [],
    client_categories: [],
    territory_3_list: [],
    client_activity: "active",
    page: 1,
    limit: 20
  });
  const [applied, setApplied] = useState<SdcDraft>(draft);

  // Qo‘llangan filtr (sahifa/limitdan tashqari) o‘zgarsa tanlov tozalanadi.
  const filterKey = JSON.stringify({ ...applied, page: 0, limit: 0 });
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setSelected(new Set());
    setMapHint(false);
  }

  const filtersQ = useQuery({
    queryKey: ["report-client-sales-sdc-filters", tenantSlug],
    enabled: Boolean(tenantSlug && hydrated),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: Filters }>(`/api/${tenantSlug}/reports/client-sales-2/filter-options`);
      return data.data;
    }
  });
  const reportQ = useQuery({
    queryKey: ["report-client-sales-sdc", tenantSlug, applied],
    enabled: Boolean(tenantSlug && hydrated),
    staleTime: STALE.report,
    queryFn: async () => {
      const p = new URLSearchParams();
      Object.entries(applied).forEach(([k, v]) => {
        if (Array.isArray(v)) {
          if (v.length) p.set(k, v.join(","));
          return;
        }
        if (v === "" || v === "all") return;
        p.set(k, String(v));
      });
      const { data } = await api.get<{ data: Report }>(`/api/${tenantSlug}/reports/client-sales-2?${p.toString()}`);
      return data.data;
    }
  });

  const cards = useMemo(() => categoryCards(reportQ.data?.category_summary ?? []), [reportQ.data?.category_summary]);

  const q = search.trim().toLowerCase();
  const clients = (reportQ.data?.clients ?? []).filter((r) => {
    if (!q || tab !== "clients") return tab === "clients" ? true : false;
    return [r.client_name, r.category, r.agent_name, r.supervisor_name, r.territory, String(r.client_id)].join(" ").toLowerCase().includes(q);
  });
  const territories = useMemo<TerritoryRow[]>(() => {
    return aggregateTerritoryRows(reportQ.data?.clients ?? [])
      .filter((r) => !q || tab !== "territory" || r.territory.toLowerCase().includes(q))
      .map((r, i) => ({ n: i + 1, ...r }));
  }, [reportQ.data?.clients, q, tab]);
  const agents = (reportQ.data?.agents_summary ?? []).filter((r) => !q || tab !== "agents" || `${r.agent_name} ${r.agent_code}`.toLowerCase().includes(q));

  if (!hydrated || !tenantSlug) return <p className="p-4 text-sm text-muted-foreground">Загрузка...</p>;

  function toggleClient(id: number) {
    setMapHint(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePage(checked: boolean) {
    setMapHint(false);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of clients) {
        if (checked) next.add(r.client_id);
        else next.delete(r.client_id);
      }
      return next;
    });
  }

  function showOnMap() {
    const href = buildClientSalesMapHref([...selected]);
    if (!href) {
      setMapHint(true);
      return;
    }
    setMapHint(false);
    router.push(href);
  }

  async function exportCurrent() {
    setExporting(true);
    try {
      if (tab === "clients") {
        await downloadXlsxSheet("prodazha-po-klientam.xlsx", "Клиенты", CLIENT_TABLE_HEADERS, clients.map(clientExportRow));
      } else if (tab === "territory") {
        await downloadXlsxSheet(
          "prodazha-po-territorii.xlsx",
          "Территории",
          TERRITORY_HEADERS,
          territories.map((r) => [r.n, r.territory, r.akb, r.okb ?? "—", pctFromOkb(r.akb, r.okb), r.qty, r.volume, r.amount])
        );
      } else {
        await downloadXlsxSheet(
          "prodazha-po-agentam.xlsx",
          "Агенты",
          AGENT_HEADERS,
          agents.map((r) => [r.agent_name, r.akb, r.okb, r.akb_percent, r.qty, r.volume, r.amount])
        );
      }
    } finally {
      setExporting(false);
    }
  }

  function applyDraft() {
    setApplied({ ...draft, page: 1 });
    setDraft({ ...draft, page: 1 });
  }

  function resetFilters() {
    const next = { ...draft, statuses: [], category_ids: [], product_ids: [], product_group_ids: [], segment_ids: [], day_visit_iso: [], agent_ids: [], supervisor_ids: [], price_types: [], client_categories: [], territory_3_list: [], from: from0, to: to0, page: 1 };
    setDraft(next);
    setApplied(next);
  }

  function goPage(page: number) {
    setApplied({ ...applied, page });
    setDraft({ ...draft, page });
  }

  const totalPages = Math.max(1, Math.ceil((reportQ.data?.total ?? 0) / applied.limit));

  return (
    <div className="space-y-4">
      <PageHeader headingId="reports-client-sales-sdc-title" className="border-0 pb-0" title="Продажи по клиентам" />
      <SdcFiltersBar opts={filtersQ.data} draft={draft} setDraft={setDraft} onApply={applyDraft} onReset={resetFilters} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {cards.map((c) => (
          <div key={c.name} className="rounded-lg border bg-card px-3 py-2 shadow-sm">
            <div className="truncate text-xs text-muted-foreground" title={c.name}>{c.name}</div>
            <div className="text-xl font-semibold tabular-nums">{pct(c.akb, c.okb).replace(" %", "%")}</div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
              <span>ОКБ {c.okb}</span>
              <span>АКБ {c.akb}</span>
            </div>
            <div className="text-[11px] tabular-nums text-foreground">{money(c.amount)}</div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-2 py-1.5 text-sm">
          {(
            [
              ["clients", "Список клиентов"],
              ["territory", "По территории"],
              ["agents", "По агентам"]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={cn(
                "inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium transition-colors",
                tab === id
                  ? "border-slate-300 bg-white text-slate-900 shadow-sm"
                  : "border-transparent bg-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900"
              )}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto flex flex-wrap items-center gap-2">
            <select className="h-8 rounded-md border border-input bg-white px-2 text-xs text-slate-800" value={applied.limit} onChange={(e) => { const limit = Number(e.target.value); const next = { ...applied, limit, page: 1 }; setApplied(next); setDraft({ ...draft, limit, page: 1 }); }}>
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>По {n}</option>)}
            </select>
            {canExport ? (
              <Button type="button" size="sm" variant="secondary" disabled={exporting} onClick={() => void exportCurrent()}>
                <FileSpreadsheet className="mr-1 h-3.5 w-3.5" /> Excel
              </Button>
            ) : null}
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-sky-300 bg-sky-100 px-3 text-xs font-medium text-sky-950 shadow-sm hover:bg-sky-200"
              onClick={showOnMap}
            >
              <MapPin className="h-3.5 w-3.5 text-sky-700" />
              Показать на карте{selected.size > 0 ? ` (${selected.size})` : ""}
            </button>
            {mapHint ? <span role="status" className="text-xs text-amber-600">{EMPTY_SELECTION_HINT}</span> : null}
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск" className="h-8 w-40 bg-white text-slate-900" />
          </span>
        </div>
        {reportQ.isError ? <p className="p-4 text-sm text-red-600">Не удалось загрузить отчёт.</p> : null}
        {reportQ.isLoading ? <p className="p-4 text-sm text-muted-foreground">Загрузка данных...</p> : null}
        {!reportQ.isLoading && tab === "clients" && clients.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Нет клиентов по текущим условиям.</p> : null}
        <div className="overflow-x-auto">
          {tab === "clients" && clients.length > 0 ? <ClientsTable rows={clients} selected={selected} onToggle={toggleClient} onTogglePage={togglePage} /> : null}
          {tab === "territory" ? <TerritoryTable rows={territories} /> : null}
          {tab === "agents" ? <AgentsTable rows={agents} /> : null}
        </div>
        {tab === "clients" ? (
          <div className="flex items-center justify-between border-t px-2 py-2 text-xs text-slate-600">
            <span>Итого: {money(reportQ.data?.totals.amount ?? 0)} · строк {reportQ.data?.total ?? 0}</span>
            <span className="flex gap-2">
              <Button type="button" size="sm" variant="outline" disabled={applied.page <= 1} onClick={() => goPage(applied.page - 1)}>Назад</Button>
              <span>{applied.page} / {totalPages}</span>
              <Button type="button" size="sm" variant="outline" disabled={applied.page >= totalPages} onClick={() => goPage(applied.page + 1)}>Вперёд</Button>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
