"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Download, Filter, History, Loader2, ShieldAlert, X } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { STALE } from "@/lib/query-stale";
import { usePermissions } from "@/lib/use-permissions";
import { Button } from "@/components/ui/button";
import { downloadAiHistory } from "@/components/settings/ai-history-export";
import { AiQuotaRequestsCard } from "@/components/settings/ai-quota-requests-card";
import { AiTeamUsageCard } from "@/components/settings/ai-team-usage-card";
import { Input } from "@/components/ui/input";
import {
  AI_HISTORY_ACTIONS,
  EMPTY_FILTERS,
  anomalyText,
  countActiveFilters,
  filtersSummary,
  filtersToQuery,
  formatWhen,
  type AiHistoryFilterState
} from "@/components/settings/ai-history.filter.pure";

type HistoryItem = {
  id: number;
  action: string;
  label: string;
  status?: string;
  question?: string;
  tools: string[];
  rows?: number;
  actor: { id: number | null; login: string | null };
  createdAt: string;
};

type HistoryResponse = {
  items?: HistoryItem[];
  total?: number;
  page?: number;
  limit?: number;
  scope?: "mine" | "all";
  anomalies?: Array<{ kind: string; login: string; count: number; window: string }>;
};

const PAGE_SIZE = 30;

/**
 * «AI jurnali» — jamoa foydalanish tarixi (Faza 1.2).
 *
 * Admin/o‘rinbosar butun jamoani ko‘radi; oddiy foydalanuvchi o‘z yozuvlarini.
 * Filtrlar: amal turi, matn, sana oralig‘i. Eksport: xlsx (o‘z tarixi).
 */
export function AiHistoryWorkspace() {
  const slug = useAuthStore((s) => s.tenantSlug);
  const perms = usePermissions();
  const [filters, setFilters] = useState<AiHistoryFilterState>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<AiHistoryFilterState>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [tab, setTab] = useState<"journal" | "team" | "requests">("journal");
  const [exportError, setExportError] = useState("");

  const query = useQuery({
    queryKey: ["ai-history", slug, filters, page],
    enabled: Boolean(slug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<HistoryResponse>(
        `/api/${slug}/ai/history${filtersToQuery(filters, { page: String(page), limit: String(PAGE_SIZE) })}`
      );
      return data;
    }
  });

  const items = query.data?.items ?? [];
  const anomalies = query.data?.anomalies ?? [];
  const total = query.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCount = countActiveFilters(filters);
  const seeAll = query.data?.scope === "all" || perms.has("assistant.history.view");

  const exportPath = useMemo(() => {
    if (!slug) return "";
    return `/api/${slug}/ai/history/export${filtersToQuery(filters, { format: "xlsx", scope: seeAll ? "all" : "mine" })}`;
  }, [slug, filters, seeAll]);

  async function exportFile() {
    if (!exportPath) return;
    setExporting(true);
    const res = await downloadAiHistory(exportPath, "ai-tarix.xlsx");
    setExporting(false);
    if (!res.ok) setExportError(res.error ?? "Eksport qilib bo‘lmadi");
  }

  function applyFilters() {
    setFilters(draft);
    setPage(1);
    setShowFilters(false);
  }

  function resetFilters() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={tab === "journal" ? "default" : "outline"}
          onClick={() => setTab("journal")}
        >
          Jurnal
        </Button>
        <Button
          type="button"
          size="sm"
          variant={tab === "team" ? "default" : "outline"}
          onClick={() => setTab("team")}
        >
          Jamoa sarfi
        </Button>
        <Button
          type="button"
          size="sm"
          variant={tab === "requests" ? "default" : "outline"}
          onClick={() => setTab("requests")}
        >
          Chegara so‘rovlari
        </Button>
      </div>

      {tab === "team" ? (
        <AiTeamUsageCard />
      ) : tab === "requests" ? (
        <div className="space-y-3">
          <AiQuotaRequestsCard status="pending" />
          <AiQuotaRequestsCard status="approved" />
        </div>
      ) : (
      <>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold">
            <History className="h-4 w-4 text-primary" /> AI jurnali
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {seeAll
              ? "Butun jamoa yordamchidan qanday foydalangani — kim, qachon va nima so‘radi."
              : "O‘z yordamchi ishlatlishingiz tarixi."}{" "}
            {total > 0 ? `Jami ${total} ta yozuv.` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowFilters((v) => !v)}>
            <Filter className="mr-1 h-3.5 w-3.5" />
            Filtr {activeCount ? `(${activeCount})` : ""}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={exporting} onClick={() => void exportFile()}>
            {exporting ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="mr-1 h-3.5 w-3.5" />
            )}
            Excel
          </Button>
        </div>
      </header>

      {anomalies.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" /> E’tibor talab qiladigan holat
          </p>
          <ul className="space-y-0.5">
            {anomalies.slice(0, 3).map((a, i) => (
              <li key={`${a.kind}-${a.login}-${i}`}>• {anomalyText(a)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {showFilters ? (
        <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={draft.action}
            onChange={(e) => setDraft({ ...draft, action: e.target.value as AiHistoryFilterState["action"] })}
            className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            aria-label="Amal turi"
          >
            <option value="">Barcha amallar</option>
            {AI_HISTORY_ACTIONS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <Input
            value={draft.q}
            onChange={(e) => setDraft({ ...draft, q: e.target.value })}
            placeholder="Savol yoki amal ichidan…"
            className="h-9 text-xs"
          />
          <Input
            type="date"
            value={draft.from}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            className="h-9 text-xs"
            aria-label="Sanadan"
          />
          <Input
            type="date"
            value={draft.to}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            className="h-9 text-xs"
            aria-label="Sanagacha"
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={applyFilters}>
              Qo‘llash
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={resetFilters}>
              <X className="mr-1 h-3.5 w-3.5" /> Tozalash
            </Button>
          </div>
        </div>
      ) : null}

      <p className="text-[11px] text-muted-foreground">{filtersSummary(filters)}</p>

      {exportError ? (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          {exportError}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/50 text-[11px] text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Vaqt</th>
              <th className="px-3 py-2 font-medium">Kim</th>
              <th className="px-3 py-2 font-medium">Amal</th>
              <th className="px-3 py-2 font-medium">Savol / tool</th>
              <th className="px-3 py-2 font-medium">Qatorlar</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                  <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                  <ShieldAlert className="mx-auto mb-1 h-4 w-4" /> Yozuv topilmadi
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="border-t border-border/60">
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{formatWhen(item.createdAt)}</td>
                  <td className="px-3 py-2">{item.actor.login ?? (item.actor.id ? `#${item.actor.id}` : "tizim")}</td>
                  <td className="px-3 py-2">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-medium">{item.label}</span>
                  </td>
                  <td className="px-3 py-2">
                    {item.question ? (
                      <span className="line-clamp-2">{item.question}</span>
                    ) : item.tools.length ? (
                      <span className="font-mono text-[10.5px] text-muted-foreground">
                        {item.tools.slice(0, 3).join(", ")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{item.rows ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-between text-xs">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Oldingi
          </Button>
          <span className="text-muted-foreground">
            {page} / {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Keyingi
          </Button>
        </div>
      ) : null}
      </>
      )}
    </div>
  );
}
