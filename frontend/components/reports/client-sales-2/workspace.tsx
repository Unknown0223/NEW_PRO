"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, MapPin } from "lucide-react";
import { api } from "@/lib/api";
import { usePermissions } from "@/lib/use-permissions";
import { STALE } from "@/lib/query-stale";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { Button } from "@/components/ui/button";
import { monthToDateRange } from "@/components/dashboard/shared/date-ranges";
import { downloadXlsxSheet } from "@/lib/download-xlsx";
import { cn } from "@/lib/utils";
import { buildClientSalesMapHref } from "../client-sales-sdc/build-map-href";
import { AgentsTablePanel } from "./agents-table";
import { ClientsTablePanel } from "./clients-table";
import { Cs2CategoryCards } from "./category-cards";
import { Cs2FiltersBar } from "./filters-bar";
import { EMPTY_SELECTION_HINT, formatDate, reportParams, type ClientRefs, type ClientRow, type ClientSales2Report, type Cs2Draft, type Cs2Tab, type FilterOptions } from "./types";

const TABS: Array<{ id: Cs2Tab; label: string }> = [
  { id: "clients", label: "По клиентам" },
  { id: "agents", label: "По агентам" }
];

export function ClientSales2Workspace() {
  const router = useRouter();
  const canExport = usePermissions().has("reports.prodazhi_klientov_2.export");
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const { from: from0, to: to0 } = monthToDateRange();

  const [tab, setTab] = useState<Cs2Tab>("clients");
  const [exporting, setExporting] = useState(false);
  const [exportingClients, setExportingClients] = useState(false);
  const [exportingAgents, setExportingAgents] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [mapHint, setMapHint] = useState(false);
  const [draft, setDraft] = useState<Cs2Draft>({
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
    price_types: [],
    order_type: "order",
    consignment_mode: "all",
    client_categories: [],
    territory_1_list: [],
    territory_2_list: [],
    territory_3_list: [],
    client_activity: "active",
    search: "",
    sum_from: "",
    sum_to: "",
    brand_ids: [],
    client_tag_ids: [],
    page: 1,
    limit: 50
  });
  const [applied, setApplied] = useState<Cs2Draft>(draft);

  // Qo‘llangan filtr (sahifa/limitdan tashqari) o‘zgarsa tanlov tozalanadi.
  const filterKey = JSON.stringify({ ...applied, page: 0, limit: 0 });
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setSelected(new Set());
    setMapHint(false);
  }

  const filtersQ = useQuery({
    queryKey: ["report-client-sales-2-filters", tenantSlug],
    enabled: Boolean(tenantSlug && hydrated),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: FilterOptions }>(`/api/${tenantSlug}/reports/client-sales-2/filter-options`);
      return data.data;
    }
  });
  const reportQ = useQuery({
    queryKey: ["report-client-sales-2", tenantSlug, applied],
    enabled: Boolean(tenantSlug && hydrated),
    staleTime: STALE.report,
    queryFn: async () => {
      const { data } = await api.get<{ data: ClientSales2Report }>(`/api/${tenantSlug}/reports/client-sales-2?${reportParams(applied).toString()}`);
      return data.data;
    }
  });
  const clientRefsQ = useQuery({
    queryKey: ["clients-references", tenantSlug, "report-client-sales-2"],
    enabled: Boolean(tenantSlug && hydrated),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<ClientRefs>(`/api/${tenantSlug}/clients/references`);
      return data;
    }
  });

  if (!hydrated || !tenantSlug) return <p className="text-sm text-muted-foreground">Загрузка...</p>;

  const report = reportQ.data;

  const applyDraft = (page = 1) => setApplied({ ...draft, page, limit: draft.limit });
  const resetFilters = () => {
    const reset: Cs2Draft = {
      ...draft,
      statuses: [],
      category_ids: [],
      product_ids: [],
      product_group_ids: [],
      segment_ids: [],
      day_visit_iso: [],
      agent_ids: [],
      price_types: [],
      order_type: "order",
      consignment_mode: "all",
      client_categories: [],
      territory_1_list: [],
      territory_2_list: [],
      territory_3_list: [],
      client_activity: "active",
      search: "",
      sum_from: "",
      sum_to: "",
      brand_ids: [],
      client_tag_ids: [],
      page: 1
    };
    setDraft(reset);
    setApplied(reset);
  };
  const patchBoth = (p: Partial<Cs2Draft>) => {
    setDraft((d) => ({ ...d, ...p }));
    setApplied((d) => ({ ...d, ...p }));
  };

  const toggleClient = (id: number) => {
    setMapHint(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const togglePage = (checked: boolean, visible: ClientRow[]) => {
    setMapHint(false);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of visible) {
        if (checked) next.add(r.client_id);
        else next.delete(r.client_id);
      }
      return next;
    });
  };
  const showOnMap = () => {
    const href = buildClientSalesMapHref([...selected]);
    if (!href) {
      setMapHint(true);
      return;
    }
    setMapHint(false);
    router.push(href);
  };

  const downloadExcel = async () => {
    setExporting(true);
    try {
      const p = reportParams(applied);
      p.set("export_limit", "5000");
      const res = await api.get<Blob>(`/api/${tenantSlug}/reports/client-sales-2/export?${p.toString()}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "prodazhi-po-klientam-2.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };
  const downloadClientsExcel = async () => {
    if (!report) return;
    setExportingClients(true);
    try {
      await downloadXlsxSheet(
        "prodazhi-po-klientam-2-klienty.xlsx",
        "Клиенты",
        ["ID клиента", "Название", "Дата создания", "Категория", "Сумма", "Кол-во", "Объем", "Агент", "Территория"],
        report.clients.map((r) => [r.client_id, r.client_name, formatDate(r.created_at), r.category || "", Number.parseFloat(r.amount) || 0, Number.parseFloat(r.qty) || 0, Number.parseFloat(r.volume) || 0, r.agent_name, r.territory])
      );
    } finally {
      setExportingClients(false);
    }
  };
  const downloadAgentsExcel = async () => {
    if (!report) return;
    setExportingAgents(true);
    try {
      await downloadXlsxSheet(
        "prodazhi-po-klientam-2-po-agentam.xlsx",
        "По агентам",
        ["Агент", "АКБ", "ОКБ", "% АКБ от ОКБ", "Кол-во", "Объем", "Сумма"],
        report.agents_summary.map((r) => [r.agent_name, r.akb, r.okb, r.akb_percent, Number.parseFloat(r.qty) || 0, Number.parseFloat(r.volume) || 0, Number.parseFloat(r.amount) || 0])
      );
    } finally {
      setExportingAgents(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Продажи по клиентам 2</h1>
      <Cs2FiltersBar opts={filtersQ.data} refs={clientRefsQ.data} draft={draft} setDraft={setDraft} onApply={() => applyDraft(1)} onReset={resetFilters} />
      <Cs2CategoryCards rows={report?.category_summary} />

      <div className="overflow-hidden rounded border bg-card">
        <div role="tablist" className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-2 py-1.5 text-sm">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={cn("rounded px-2 py-0.5", tab === t.id && "bg-background font-medium shadow-sm")}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
          <span className="ml-auto flex flex-wrap items-center gap-2">
            {tab === "clients" ? (
              <>
                {mapHint ? <span role="status" className="text-xs text-amber-600">{EMPTY_SELECTION_HINT}</span> : null}
                <button
                  type="button"
                  className="inline-flex h-8 items-center rounded-md border border-sky-300 bg-sky-50 px-2 text-xs font-medium text-sky-800 hover:bg-sky-100"
                  onClick={showOnMap}
                >
                  <MapPin className="mr-1 h-3.5 w-3.5" /> Показать на карте{selected.size > 0 ? ` (${selected.size})` : ""}
                </button>
              </>
            ) : null}
            {canExport ? (
              <Button variant="outline" size="sm" onClick={() => void downloadExcel()} disabled={exporting}>
                <FileSpreadsheet className="mr-1 h-4 w-4" />
                Excel (оба)
              </Button>
            ) : null}
          </span>
        </div>

        {tab === "clients" ? (
          <ClientsTablePanel
            rows={report?.clients ?? []}
            loading={reportQ.isLoading}
            total={report?.total ?? 0}
            totalAmount={report?.totals.amount ?? 0}
            page={applied.page}
            limit={applied.limit}
            selected={selected}
            canExport={canExport}
            exporting={exportingClients}
            search={clientSearch}
            onSearch={setClientSearch}
            onToggle={toggleClient}
            onTogglePage={togglePage}
            onLimit={(limit) => patchBoth({ limit, page: 1 })}
            onPage={(page) => patchBoth({ page })}
            onExport={() => void downloadClientsExcel()}
          />
        ) : (
          <AgentsTablePanel rows={report?.agents_summary ?? []} loading={reportQ.isLoading} canExport={canExport} exporting={exportingAgents} onExport={() => void downloadAgentsExcel()} />
        )}
      </div>
    </div>
  );
}
