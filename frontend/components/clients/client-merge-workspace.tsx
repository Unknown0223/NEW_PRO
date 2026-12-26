"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { matchesSearchTokens } from "@/lib/search-text";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { getUserFacingError } from "@/lib/error-utils";
import { usePermissions } from "@/lib/use-permissions";
import { STALE } from "@/lib/query-stale";
import { cityStoredCodeToDisplayLabel, pickCityTerritoryHint } from "@/lib/city-territory-hint";
import { optionsToValueLabelMap } from "@/lib/ref-select-options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Store,
  Trash2
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CompareMergeOverlay, type MergeDuplicateGroup } from "./client-merge-compare-overlay";
import { type ClientDedupePreview } from "./client-merge-compare-shared";
import {
  ClientMergeFilterBar,
  MERGE_SEARCH_FIELD_OPTS,
  buildDupQueryString,
  defaultAppliedDupFilters,
  type AppliedDupFilters
} from "./client-merge-filters";

type DuplicateGroup = MergeDuplicateGroup;

type DuplicateCandidatesResponse = {
  tab: "fields" | "geo";
  groups: DuplicateGroup[];
  total: number;
  page: number;
  limit: number;
  truncated: boolean;
};

type MergeSessionRow = {
  master_client_id: number;
  master_name: string;
  merged_by_user_id: number | null;
  merged_by_name: string | null;
  merged_at: string;
  merged_clients_count: number;
};

type MergeSessionsResponse = {
  data: MergeSessionRow[];
  total: number;
  page: number;
  limit: number;
};

type SavedDupRow = {
  id: number;
  created_at: string;
  master_client_id: number;
  master_name: string;
  note: string | null;
  created_by_user_id: number | null;
  created_by_name: string | null;
  similar_count: number;
  not_merged_count: number;
};

type CityTerritoryHintRow = {
  region_stored: string | null;
  region_label: string | null;
  zone_stored: string | null;
  zone_label: string | null;
  district_stored: string | null;
  district_label: string | null;
};

type ClientRefs = {
  zones?: string[];
  regions?: string[];
  cities?: string[];
  region_options?: { value: string; label: string }[];
  city_options?: { value: string; label: string }[];
  city_territory_hints?: Record<string, CityTerritoryHintRow>;
  client_formats?: string[];
  categories?: string[];
  category_options?: { value: string; label: string }[];
  client_type_options?: { value: string; label: string }[];
  client_format_options?: { value: string; label: string }[];
  sales_channel_options?: { value: string; label: string }[];
};

/** API label bo‘sh yoki kod bilan bir xil bo‘lsa — AD_ASAKA → «Asaka» kabi */
function cityDisplayLabel(value: string, apiLabel?: string | null): string {
  const api = (apiLabel ?? "").trim();
  const raw = value.trim();
  if (!raw) return "—";
  if (api && api !== raw) return api;
  const parts = raw.split("_").filter(Boolean);
  if (parts.length >= 2 && /^[A-Z0-9]{2,}$/i.test(parts[0]!)) {
    const tail = parts.slice(1).join(" ");
    if (!tail) return raw;
    return tail
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  return raw;
}

type StaffPick = { id: number; fio: string };

type MainTab = "fields" | "geo" | "saved" | "merged";

const MERGE_TABLE_CARD_CLASS = "overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-slate-200/70";
const MERGE_TABLE_TOOLBAR_CLASS =
  "flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3";
const MERGE_TABLE_PAGINATION_CLASS =
  "flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-[13px] text-slate-600";

function formatRuShortDateTime(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}.${mm} ${hh}:${mi}`;
}

function formatPinflDisplay(v: string | null | undefined): string {
  if (v == null || v.trim() === "" || v === "0") return "—";
  const t = v.replace(/\D/g, "");
  if (t.length <= 6) return v;
  return `${t.slice(0, 6)}…${t.slice(-2)}`;
}

type MergeResult = {
  kept: number;
  merged: number[];
  orders_reassigned: number;
  payments_reassigned: number;
  irreversible?: boolean;
  consequences?: string[];
};

type MergePreviewResult = {
  keep_client_id: number;
  merge_client_ids: number[];
  orders_to_reassign: number;
  payments_to_reassign: number;
  sales_returns_to_reassign: number;
  equipment_to_reassign: number;
  photo_reports_to_reassign: number;
  visits_to_reassign: number;
  opening_balances_to_reassign: number;
  total_balance_before: string;
  master_balance_before: string;
  expected_master_balance_after: string;
  conflict_summary: { safe: number; warning: number; critical: number };
  irreversible?: boolean;
  consequences?: string[];
};

export function ClientMergeWorkspace() {
  const hydrated = useAuthStoreHydrated();
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const qc = useQueryClient();
  const { has } = usePermissions();
  const canMerge = has("clients.obedinenie.update");
  const canSaveGroup = has("clients.obedinenie.create");
  const canDeleteGroup = has("clients.obedinenie.delete");
  const canHistory = has("clients.obedinenie.history");

  const [mainTab, setMainTab] = useState<MainTab>("fields");
  const [dupPage, setDupPage] = useState(1);
  const [dupLimit, setDupLimit] = useState(10);
  const [mergedPage, setMergedPage] = useState(1);
  const [mergedLimit] = useState(10);
  const [mergedTableSearch, setMergedTableSearch] = useState("");
  const [tableRowFilter, setTableRowFilter] = useState("");

  const [draft, setDraft] = useState<AppliedDupFilters>(() => defaultAppliedDupFilters());
  const [applied, setApplied] = useState<AppliedDupFilters>(() => defaultAppliedDupFilters());

  const [compareOpen, setCompareOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState<DuplicateGroup | null>(null);
  const [masterId, setMasterId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 6000);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    setDupPage(1);
  }, [mainTab]);

  useEffect(() => {
    setDupPage(1);
  }, [dupLimit]);

  const refsQ = useQuery({
    queryKey: ["client-merge", "refs", tenantSlug],
    enabled: Boolean(hydrated && tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<ClientRefs>(`/api/${tenantSlug}/clients/references`);
      return data;
    }
  });

  const agentsQ = useQuery({
    queryKey: ["client-merge", "agents", tenantSlug],
    enabled: Boolean(hydrated && tenantSlug),
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ data: StaffPick[] }>(`/api/${tenantSlug}/agents?picker=1`);
      return data.data ?? [];
    }
  });

  const dupQs = useMemo(
    () =>
      buildDupQueryString(mainTab === "geo" ? "geo" : "fields", dupPage, dupLimit, applied),
    [mainTab, dupPage, dupLimit, applied]
  );

  const dupQuery = useQuery({
    queryKey: ["client-duplicate-candidates", tenantSlug, dupQs],
    enabled: Boolean(hydrated && tenantSlug && (mainTab === "fields" || mainTab === "geo")),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<DuplicateCandidatesResponse>(
        `/api/${tenantSlug}/clients/duplicate-candidates?${dupQs}`
      );
      return data;
    }
  });

  const mergeSessionsQs = useMemo(() => {
    const p = new URLSearchParams();
    p.set("page", String(mergedPage));
    p.set("limit", String(mergedLimit));
    if (mergedTableSearch.trim()) p.set("search", mergedTableSearch.trim());
    return p.toString();
  }, [mergedPage, mergedLimit, mergedTableSearch]);

  const mergedQuery = useQuery({
    queryKey: ["client-merge-sessions", tenantSlug, mergeSessionsQs],
    enabled: Boolean(hydrated && tenantSlug && mainTab === "merged"),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<MergeSessionsResponse>(
        `/api/${tenantSlug}/clients/merge-sessions?${mergeSessionsQs}`
      );
      return data;
    }
  });

  const savedQuery = useQuery({
    queryKey: ["client-saved-dup-groups", tenantSlug],
    enabled: Boolean(hydrated && tenantSlug && mainTab === "saved"),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{ data: SavedDupRow[] }>(`/api/${tenantSlug}/clients/saved-duplicate-groups`);
      return data.data ?? [];
    }
  });

  const deleteSavedMut = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/${tenantSlug}/clients/saved-duplicate-groups/${id}`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["client-saved-dup-groups", tenantSlug] });
    }
  });

  const saveGroupMut = useMutation({
    mutationFn: async (body: { master_client_id: number; client_ids: number[]; note?: string | null }) => {
      await api.post(`/api/${tenantSlug}/clients/saved-duplicate-groups`, body);
    },
    onSuccess: () => {
      setBanner({ kind: "ok", text: "Группа сохранена." });
      void qc.invalidateQueries({ queryKey: ["client-saved-dup-groups", tenantSlug] });
    },
    onError: (err: unknown) =>
      setBanner({ kind: "err", text: getUserFacingError(err, "Не удалось сохранить.") })
  });

  const mergeMutation = useMutation({
    mutationFn: async (body: { keep_client_id: number; merge_client_ids: number[] }) => {
      const { data } = await api.post<MergeResult>(`/api/${tenantSlug}/clients/merge`, body);
      return data;
    },
    onSuccess: (res) => {
      setBanner({
        kind: "ok",
        text: `Объединено: #${res.kept}, заказов ${res.orders_reassigned}, платежей ${res.payments_reassigned}.`
      });
      void qc.invalidateQueries({ queryKey: ["client-duplicate-candidates", tenantSlug] });
      void qc.invalidateQueries({ queryKey: ["client-merge-sessions", tenantSlug] });
      setCompareOpen(false);
      setActiveGroup(null);
      setMasterId(null);
    },
    onError: (err: unknown) => {
      const ax = err as { response?: { status?: number; data?: { error?: string } } };
      const code = ax.response?.data?.error;
      if (ax.response?.status === 409) setBanner({ kind: "err", text: "Один из клиентов уже был объединён." });
      else if (code === "NoMergeTargets") setBanner({ kind: "err", text: "Нет клиентов для объединения." });
      else setBanner({ kind: "err", text: getUserFacingError(err, "Не удалось объединить.") });
    }
  });

  const agentOptions = useMemo(
    () =>
      (agentsQ.data ?? []).map((a) => ({
        value: String(a.id),
        label: a.fio?.trim() || `ID ${a.id}`
      })),
    [agentsQ.data]
  );

  const regionOptionsLabeled = useMemo(() => {
    const d = refsQ.data;
    if ((d?.region_options ?? []).length > 0) {
      return (d!.region_options ?? []).map((r) => ({
        value: r.value,
        label: (r.label ?? "").trim() || r.value
      }));
    }
    if ((d?.regions ?? []).length > 0) {
      return (d!.regions ?? []).map((r) => ({ value: r, label: r }));
    }
    const m = new Map<string, string>();
    for (const h of Object.values(d?.city_territory_hints ?? {})) {
      if (!h.region_stored) continue;
      const lb = (h.region_label ?? "").trim() || h.region_stored;
      if (!m.has(h.region_stored)) m.set(h.region_stored, lb);
    }
    return Array.from(m.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "ru"));
  }, [refsQ.data]);

  const allCityOptions = useMemo(() => {
    const d = refsQ.data;
    if ((d?.city_options ?? []).length > 0) {
      return (d!.city_options ?? []).map((r) => ({
        value: r.value,
        label: cityDisplayLabel(r.value, r.label)
      }));
    }
    return (d?.cities ?? []).map((c) => ({ value: c, label: cityDisplayLabel(c, null) }));
  }, [refsQ.data]);

  const filteredZoneOptions = useMemo(() => {
    const d = refsQ.data;
    const hints = d?.city_territory_hints;
    const zonesRef = d?.zones ?? [];
    const m = new Map<string, string>();
    for (const h of Object.values(hints ?? {})) {
      if (!h.zone_stored) continue;
      if (draft.region && h.region_stored !== draft.region) continue;
      const lb = (h.zone_label ?? "").trim() || h.zone_stored;
      m.set(h.zone_stored, lb);
    }
    for (const z of zonesRef) {
      const t = z.trim();
      if (!t) continue;
      if (draft.region) {
        const linked = Object.values(hints ?? {}).some(
          (h) => h.zone_stored === t && h.region_stored === draft.region
        );
        if (!linked) continue;
      }
      if (!m.has(t)) m.set(t, t);
    }
    return Array.from(m.entries())
      .map(([value, label]) => ({ value, label: label.trim() || value }))
      .sort((a, b) => a.label.localeCompare(b.label, "ru"));
  }, [refsQ.data, draft.region]);

  const filteredCityOptions = useMemo(() => {
    const hints = refsQ.data?.city_territory_hints;
    return allCityOptions.filter((o) => {
      const h = pickCityTerritoryHint(hints, o.value);
      if (draft.region) {
        if (!h || !h.region_stored || h.region_stored !== draft.region) return false;
      }
      if (draft.zone) {
        if (!h || !h.zone_stored || h.zone_stored !== draft.zone) return false;
      }
      return true;
    });
  }, [allCityOptions, draft.region, draft.zone, refsQ.data?.city_territory_hints]);

  const clientTypeOptionsLabeled = useMemo(() => {
    const raw = refsQ.data?.client_type_options ?? [];
    return raw.map((o) => {
      const lb = (o.label ?? "").trim();
      return {
        value: o.value,
        label: lb && lb.toLowerCase() !== o.value.trim().toLowerCase() ? lb : o.value
      };
    });
  }, [refsQ.data?.client_type_options]);

  const applyFilters = () => {
    setApplied({ ...draft });
    setDupPage(1);
  };

  const resetFilters = () => {
    const z = defaultAppliedDupFilters();
    setDraft(z);
    setApplied(z);
    setDupPage(1);
  };

  const openCompare = useCallback((g: DuplicateGroup) => {
    setActiveGroup(g);
    setMasterId(null);
    setCompareOpen(true);
  }, []);

  const runMerge = () => {
    if (!activeGroup || masterId == null) return;
    const mergeIds = activeGroup.client_ids.filter((id) => id !== masterId);
    if (mergeIds.length === 0) {
      setBanner({ kind: "err", text: "Выберите мастера и минимум одного дубликата." });
      return;
    }
    mergeMutation.mutate({ keep_client_id: masterId, merge_client_ids: mergeIds });
  };

  const mergePreviewQ = useQuery({
    queryKey: ["client-merge-preview", tenantSlug, activeGroup?.key, masterId],
    enabled: Boolean(tenantSlug && compareOpen && activeGroup && masterId != null),
    staleTime: 0,
    queryFn: async () => {
      const mergeIds = (activeGroup?.client_ids ?? []).filter((id) => id !== masterId);
      const { data } = await api.post<MergePreviewResult>(`/api/${tenantSlug}/clients/merge-preview`, {
        keep_client_id: masterId,
        merge_client_ids: mergeIds
      });
      return data;
    }
  });

  const saveCurrentGroup = () => {
    if (!activeGroup || masterId == null) return;
    const ids = activeGroup.client_ids;
    if (ids.length < 2) return;
    saveGroupMut.mutate({ master_client_id: masterId, client_ids: ids, note: null });
  };

  const toggleSearchField = (id: string, checked: boolean) => {
    setDraft((prev) => {
      const set = new Set(prev.search_fields);
      if (checked) set.add(id);
      else set.delete(id);
      if (set.size === 0) return { ...prev, search_fields: ["name"] };
      return { ...prev, search_fields: Array.from(set) };
    });
  };

  const selectAllSearchFields = () => {
    setDraft((prev) => ({ ...prev, search_fields: MERGE_SEARCH_FIELD_OPTS.map((x) => x.id) }));
  };

  const toggleClientType = (code: string, checked: boolean) => {
    setDraft((prev) => {
      const set = new Set(prev.client_type_codes);
      if (checked) set.add(code);
      else set.delete(code);
      return { ...prev, client_type_codes: Array.from(set) };
    });
  };

  const searchFieldsSummary = useMemo(() => {
    if (draft.search_fields.length >= MERGE_SEARCH_FIELD_OPTS.length) return "Все поля";
    const labels = MERGE_SEARCH_FIELD_OPTS.filter((o) => draft.search_fields.includes(o.id)).map((o) => o.label);
    return labels.length ? labels.join(", ") : "Название, Название компании";
  }, [draft.search_fields]);

  const filteredDupGroups = useMemo(() => {
    const q = tableRowFilter.trim().toLowerCase();
    const rows = dupQuery.data?.groups ?? [];
    if (!q) return rows;
    return rows.filter((g) => {
      const p0 = g.previews[0];
      const hay = [p0?.name, p0?.legal_name, p0?.phone, g.key].join(" ");
      return matchesSearchTokens(hay, tableRowFilter);
    });
  }, [dupQuery.data?.groups, tableRowFilter]);

  const dupTotalPages = Math.max(1, Math.ceil((dupQuery.data?.total ?? 0) / dupLimit));

  if (!hydrated || !tenantSlug) {
    return (
      <PageShell className="bg-muted">
        <div className="flex items-center gap-2 p-6 text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Загрузка…
        </div>
      </PageShell>
    );
  }

  const tabTriggers = (
    <TabsList className="h-auto flex-wrap justify-end gap-1 rounded-xl bg-card p-1 shadow-sm ring-1 ring-slate-200/70">
      <TabsTrigger
        value="fields"
        className="rounded-lg px-4 py-2 text-[13px] font-medium data-[state=inactive]:text-slate-500 data-[state=active]:bg-[var(--salec-color-action-primary)] data-[state=active]:text-white data-[state=active]:shadow-sm"
      >
        По полям
      </TabsTrigger>
      <TabsTrigger
        value="geo"
        className="rounded-lg px-4 py-2 text-[13px] font-medium data-[state=inactive]:text-slate-500 data-[state=active]:bg-[var(--salec-color-action-primary)] data-[state=active]:text-white data-[state=active]:shadow-sm"
      >
        По местоположению
      </TabsTrigger>
      <TabsTrigger
        value="saved"
        className="rounded-lg px-4 py-2 text-[13px] font-medium data-[state=inactive]:text-slate-500 data-[state=active]:bg-[var(--salec-color-action-primary)] data-[state=active]:text-white data-[state=active]:shadow-sm"
      >
        Сохранённые
      </TabsTrigger>
      {canHistory ? (
        <TabsTrigger
          value="merged"
          className="rounded-lg px-4 py-2 text-[13px] font-medium data-[state=inactive]:text-slate-500 data-[state=active]:bg-[var(--salec-color-action-primary)] data-[state=active]:text-white data-[state=active]:shadow-sm"
        >
          Объединённые
        </TabsTrigger>
      ) : null}
    </TabsList>
  );

  return (
    <Tabs value={mainTab} onValueChange={(v) => setMainTab(v as MainTab)} className="flex min-h-0 flex-1 flex-col bg-muted">
      <PageShell className="flex flex-col space-y-0 bg-muted pb-8">
        <div className="px-4 pb-4 pt-3 sm:px-6">
          <PageHeader
            headingId="client-merge-title"
            className="border-0 pb-0"
            title="Объединение клиентов"
            actions={tabTriggers}
          />
        </div>

        {banner ? (
          <div
            className={cn(
              "mx-4 mt-2 rounded-md border px-3 py-2 text-sm",
              banner.kind === "ok"
                ? "border-[color-mix(in_srgb,var(--salec-color-status-success)_40%,transparent)] bg-[var(--salec-color-status-success)]/10 text-[var(--salec-color-soft-on-success)] dark:text-[var(--salec-color-action-primary)]"
                : "border-destructive/40 bg-destructive/10 text-destructive"
            )}
          >
            {banner.text}
          </div>
        ) : null}

        <TabsContent value="fields" className="mt-0 flex flex-1 flex-col space-y-4 px-4 sm:px-6">
          <ClientMergeFilterBar
            draft={draft}
            setDraft={setDraft}
            agentOptions={agentOptions}
            regionOptions={regionOptionsLabeled}
            zoneOptions={filteredZoneOptions}
            cityOptions={filteredCityOptions}
            clientTypeOptions={clientTypeOptionsLabeled}
            refs={refsQ.data}
            searchFieldsSummary={searchFieldsSummary}
            toggleSearchField={toggleSearchField}
            selectAllSearchFields={selectAllSearchFields}
            toggleClientType={toggleClientType}
            onApply={applyFilters}
            onReset={resetFilters}
          />
          {dupQuery.data?.truncated ? (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-900">
              Показаны не все группы — уточните фильтры (лимит выборки на сервере).
            </div>
          ) : null}
          <DupCandidatesSection
            dupLimit={dupLimit}
            setDupLimit={setDupLimit}
            tableRowFilter={tableRowFilter}
            setTableRowFilter={setTableRowFilter}
            onRefresh={() => void dupQuery.refetch()}
            loading={dupQuery.isFetching}
            groups={filteredDupGroups}
            tableLoading={dupQuery.isLoading}
            tableError={dupQuery.isError}
            onOpenMerge={openCompare}
            page={dupPage}
            totalPages={dupTotalPages}
            total={dupQuery.data?.total ?? 0}
            onPageChange={setDupPage}
          />
        </TabsContent>

        <TabsContent value="geo" className="mt-0 flex flex-1 flex-col space-y-4 px-4 sm:px-6">
          <ClientMergeFilterBar
            draft={draft}
            setDraft={setDraft}
            agentOptions={agentOptions}
            regionOptions={regionOptionsLabeled}
            zoneOptions={filteredZoneOptions}
            cityOptions={filteredCityOptions}
            clientTypeOptions={clientTypeOptionsLabeled}
            refs={refsQ.data}
            showGeoRadius
            searchFieldsSummary={searchFieldsSummary}
            toggleSearchField={toggleSearchField}
            selectAllSearchFields={selectAllSearchFields}
            toggleClientType={toggleClientType}
            onApply={applyFilters}
            onReset={resetFilters}
          />
          <DupCandidatesSection
            dupLimit={dupLimit}
            setDupLimit={setDupLimit}
            tableRowFilter={tableRowFilter}
            setTableRowFilter={setTableRowFilter}
            onRefresh={() => void dupQuery.refetch()}
            loading={dupQuery.isFetching}
            groups={filteredDupGroups}
            tableLoading={dupQuery.isLoading}
            tableError={dupQuery.isError}
            onOpenMerge={openCompare}
            geoMode
            page={dupPage}
            totalPages={dupTotalPages}
            total={dupQuery.data?.total ?? 0}
            onPageChange={setDupPage}
          />
        </TabsContent>

        <TabsContent value="saved" className="mt-0 space-y-4 px-4 sm:px-6">
          <div className={MERGE_TABLE_CARD_CLASS}>
            <div className={MERGE_TABLE_TOOLBAR_CLASS}>
              <span className="text-xs text-slate-500">Сохранённые группы для последующего объединения</span>
              <Button type="button" variant="outline" size="icon" onClick={() => void savedQuery.refetch()}>
                <RefreshCw className={cn("h-4 w-4", savedQuery.isFetching && "animate-spin")} />
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Дата сохранения</TableHead>
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Основной клиент</TableHead>
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Описания</TableHead>
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Кто создал</TableHead>
                  <TableHead className="text-right text-[12.5px] font-medium text-slate-500">Похожих</TableHead>
                  <TableHead className="text-right text-[12.5px] font-medium text-slate-500">Не объединены</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {savedQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                      Загрузка…
                    </TableCell>
                  </TableRow>
                ) : savedQuery.data?.length ? (
                  savedQuery.data.map((r) => (
                    <TableRow key={r.id} className="even:bg-[var(--salec-color-soft-success)]/40 hover:bg-[var(--salec-color-soft-success)]/70">
                      <TableCell className="whitespace-nowrap text-sm">{formatRuShortDateTime(r.created_at)}</TableCell>
                      <TableCell>
                        <Link href={`/clients/${r.master_client_id}`} className="text-primary hover:underline">
                          {r.master_name}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                        {r.note ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm">{r.created_by_name ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm">
                          <Store className="h-3.5 w-3.5 text-muted-foreground" />
                          {r.similar_count}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{r.not_merged_count}</TableCell>
                      <TableCell>
                        {canDeleteGroup ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => deleteSavedMut.mutate(r.id)}
                            disabled={deleteSavedMut.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground">
                      Нет сохранённых групп. Откройте сравнение дубликатов и нажмите «Сохранить группу».
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="merged" className="mt-0 space-y-4 px-4 sm:px-6">
          <div className={MERGE_TABLE_CARD_CLASS}>
            <div className={MERGE_TABLE_TOOLBAR_CLASS}>
              <Input
                placeholder="Поиск по названию клиента…"
                value={mergedTableSearch}
                onChange={(e) => {
                  setMergedTableSearch(e.target.value);
                  setMergedPage(1);
                }}
                className="h-10 max-w-xs rounded-full border-border bg-card"
              />
              <Button type="button" variant="outline" size="icon" onClick={() => void mergedQuery.refetch()}>
                <RefreshCw className={cn("h-4 w-4", mergedQuery.isFetching && "animate-spin")} />
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Название клиента</TableHead>
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Объединил(а)</TableHead>
                  <TableHead className="text-[12.5px] font-medium text-slate-500">Дата объединения</TableHead>
                  <TableHead className="text-right text-[12.5px] font-medium text-slate-500">Кол-во объединённых</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mergedQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                      Загрузка…
                    </TableCell>
                  </TableRow>
                ) : mergedQuery.data?.data.length ? (
                  mergedQuery.data.data.map((r, idx) => (
                    <TableRow key={`${r.master_client_id}-${r.merged_at}-${idx}`} className="even:bg-[var(--salec-color-soft-success)]/40 hover:bg-[var(--salec-color-soft-success)]/70">
                      <TableCell>
                        <Link href={`/clients/${r.master_client_id}`} className="text-primary hover:underline">
                          {r.master_name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-sm">{r.merged_by_name ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{formatRuShortDateTime(r.merged_at)}</TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm">
                          <Store className="h-3.5 w-3.5 text-muted-foreground" />
                          {r.merged_clients_count}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      История объединений пуста.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <MergedPagination
              page={mergedPage}
              total={mergedQuery.data?.total ?? 0}
              limit={mergedLimit}
              onPageChange={setMergedPage}
            />
          </div>
        </TabsContent>
      </PageShell>

      {compareOpen && activeGroup ? (
        <CompareMergeOverlay
          group={activeGroup}
          masterId={masterId}
          setMasterId={setMasterId}
          mergePreview={mergePreviewQ.data ?? null}
          mergePreviewLoading={mergePreviewQ.isLoading || mergePreviewQ.isFetching}
          onClose={() => {
            setCompareOpen(false);
            setActiveGroup(null);
          }}
          onMerge={canMerge ? runMerge : undefined}
          onSave={canSaveGroup ? saveCurrentGroup : undefined}
          merging={mergeMutation.isPending}
          saving={saveGroupMut.isPending}
          displayMaps={{
            salesChannel: optionsToValueLabelMap(refsQ.data?.sales_channel_options),
            clientType: optionsToValueLabelMap(refsQ.data?.client_type_options),
            clientFormat: optionsToValueLabelMap(refsQ.data?.client_format_options),
            category: optionsToValueLabelMap(refsQ.data?.category_options)
          }}
        />
      ) : null}
    </Tabs>
  );
}


function territoryDisplay(p: ClientDedupePreview): string {
  const parts = [p.region, p.zone, p.city]
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .map((x) => cityStoredCodeToDisplayLabel(x));
  return parts.length ? parts.join(" / ") : "—";
}

function agentFromTeam(p: ClientDedupePreview): string {
  const raw = p.team_lines?.[0] ?? "";
  const chunks = raw.split("|");
  return chunks[1]?.trim() || "—";
}

function DupCandidatesSection(props: {
  dupLimit: number;
  setDupLimit: (n: number) => void;
  tableRowFilter: string;
  setTableRowFilter: (s: string) => void;
  onRefresh: () => void;
  loading: boolean;
  groups: DuplicateGroup[];
  tableLoading: boolean;
  tableError: boolean;
  onOpenMerge: (g: DuplicateGroup) => void;
  geoMode?: boolean;
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  const colSpan = props.geoMode ? 9 : 8;
  const from = props.total === 0 ? 0 : (props.page - 1) * props.dupLimit + 1;
  const to = Math.min(props.page * props.dupLimit, props.total);

  return (
    <div className={MERGE_TABLE_CARD_CLASS}>
      <div className={MERGE_TABLE_TOOLBAR_CLASS}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={props.onRefresh}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-slate-600 transition hover:bg-muted"
          >
            <RefreshCw className={cn("h-4 w-4", props.loading && "animate-spin")} />
          </button>
          <select
            value={String(props.dupLimit)}
            onChange={(e) => props.setDupLimit(Number.parseInt(e.target.value, 10) || 10)}
            className="flex h-10 w-[72px] cursor-pointer appearance-none rounded-lg border border-border bg-card bg-[length:12px] bg-[right_0.65rem_center] bg-no-repeat px-3 pr-8 text-[13px] text-slate-700"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`
            }}
          >
            <option value="10">10</option>
            <option value="25">25</option>
            <option value="50">50</option>
          </select>
        </div>
        <div className="flex h-10 flex-1 max-w-[320px] items-center gap-2 rounded-full border border-border bg-card px-4 text-[13px] text-slate-500 shadow-sm">
          <input
            placeholder="Поиск в текущей странице…"
            value={props.tableRowFilter}
            onChange={(e) => props.setTableRowFilter(e.target.value)}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            <TableHead className="text-[12.5px] font-medium text-slate-500">Название клиента</TableHead>
            <TableHead className="text-[12.5px] font-medium text-slate-500">Название фирмы</TableHead>
            <TableHead className="text-[12.5px] font-medium text-slate-500">ИНН</TableHead>
            <TableHead className="text-[12.5px] font-medium text-slate-500">ПИНФЛ</TableHead>
            <TableHead className="text-[12.5px] font-medium text-slate-500">Телефон</TableHead>
            {props.geoMode ? (
              <TableHead className="text-[12.5px] font-medium text-slate-500">Агент</TableHead>
            ) : (
              <TableHead className="text-[12.5px] font-medium text-slate-500">Номер договора</TableHead>
            )}
            <TableHead className="text-[12.5px] font-medium text-slate-500">
              {props.geoMode ? "Территория" : "Адрес"}
            </TableHead>
            <TableHead className="text-right text-[12.5px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1">
                Кол-во похожих
                <ChevronDown className="h-3 w-3 text-[var(--salec-color-action-primary)]" />
              </span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {props.tableLoading ? (
            <TableRow>
              <TableCell colSpan={colSpan} className="py-8 text-center text-slate-500">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                Загрузка…
              </TableCell>
            </TableRow>
          ) : props.tableError ? (
            <TableRow>
              <TableCell colSpan={colSpan} className="py-8 text-center text-destructive">
                Ошибка загрузки
              </TableCell>
            </TableRow>
          ) : !props.groups.length ? (
            <TableRow>
              <TableCell colSpan={colSpan} className="py-8 text-center text-slate-500">
                Нет данных по текущим фильтрам.
              </TableCell>
            </TableRow>
          ) : (
            props.groups.map((g, idx) => {
              const p = g.previews[0];
              if (!p) return null;
              return (
                <TableRow
                  key={`${g.reason}-${g.key}`}
                  className={cn(
                    "text-[13px] text-slate-700",
                    idx % 2 === 0 ? "bg-[var(--salec-color-soft-success)]/40" : "bg-card",
                    "hover:bg-[var(--salec-color-soft-success)]/70"
                  )}
                >
                  <TableCell className="max-w-[200px] font-medium text-[var(--salec-color-status-success)]">
                    <Link href={`/clients/${p.id}`} className="hover:underline">
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate">{p.legal_name ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{p.inn?.trim() || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{formatPinflDisplay(p.client_pinfl)}</TableCell>
                  <TableCell className="whitespace-nowrap">{p.phone ?? "—"}</TableCell>
                  {props.geoMode ? (
                    <TableCell className="max-w-[160px] truncate">{agentFromTeam(p)}</TableCell>
                  ) : (
                    <TableCell>{p.contract_number?.trim() || "—"}</TableCell>
                  )}
                  <TableCell className="max-w-[160px] truncate">
                    {props.geoMode ? territoryDisplay(p) : p.address?.trim() || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      onClick={() => props.onOpenMerge(g)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[var(--salec-color-soft-success)] px-2 py-1 text-[12px] font-medium text-[var(--salec-color-status-success)] ring-1 ring-[color-mix(in_srgb,var(--salec-color-status-success)_25%,white)] transition hover:bg-[var(--salec-color-soft-success)] hover:ring-[color-mix(in_srgb,var(--salec-color-status-success)_35%,white)]"
                    >
                      <Store className="h-3.5 w-3.5" />
                      {g.count}
                    </button>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <div className={MERGE_TABLE_PAGINATION_CLASS}>
        <span>
          Показано{" "}
          <span className="font-medium text-[var(--salec-color-status-success)]">
            {from} - {to} / {props.total}
          </span>
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={props.page <= 1}
            onClick={() => props.onPageChange(props.page - 1)}
            className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-muted disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 tabular-nums">
            {props.page} / {props.totalPages}
          </span>
          <button
            type="button"
            disabled={props.page >= props.totalPages}
            onClick={() => props.onPageChange(props.page + 1)}
            className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-muted disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function MergedPagination(props: {
  page: number;
  total: number;
  limit: number;
  onPageChange: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(props.total / props.limit));
  const from = props.total === 0 ? 0 : (props.page - 1) * props.limit + 1;
  const to = Math.min(props.page * props.limit, props.total);
  return (
    <div className={MERGE_TABLE_PAGINATION_CLASS}>
      <span>
        Показано{" "}
        <span className="font-medium text-[var(--salec-color-status-success)]">
          {from} - {to} / {props.total}
        </span>
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={props.page <= 1}
          onClick={() => props.onPageChange(props.page - 1)}
          className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-muted disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2 tabular-nums">
          {props.page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={props.page >= totalPages}
          onClick={() => props.onPageChange(props.page + 1)}
          className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-muted disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
