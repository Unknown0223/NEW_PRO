"use client";

import { AssignmentHistoryCards } from "@/components/clients/assignment-history/assignment-history-cards";
import { AssignmentHistoryClientDialog } from "@/components/clients/assignment-history/assignment-history-client-dialog";
import {
  AssignmentHistoryClients,
  SourceLegend
} from "@/components/clients/assignment-history/assignment-history-clients";
import { AssignmentHistoryFilters } from "@/components/clients/assignment-history/assignment-history-filters";
import { AssignmentHistoryRestorePanel } from "@/components/clients/assignment-history/assignment-history-restore-panel";
import { AssignmentHistoryUnits } from "@/components/clients/assignment-history/assignment-history-units";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/auth-store";
import {
  HISTORY_PAGE_SIZE,
  clientsRestoreTarget,
  fetchAssignmentHistory,
  restoreAssignmentHistory,
  type HistoryFilters,
  type RestoreResponse,
  type RestoreTarget
} from "@/lib/client-assignment-history-api";
import { getUserFacingError } from "@/lib/error-utils";
import { usePermissions } from "@/lib/use-permissions";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useDeferredValue, useState } from "react";

function tashkentYmd(offsetDays = 0): string {
  return new Date(Date.now() + 5 * 3_600_000 - offsetDays * 86_400_000).toISOString().slice(0, 10);
}

const INITIAL_FILTERS: HistoryFilters = {
  from: tashkentYmd(7),
  to: tashkentYmd(),
  change: "any",
  section: "",
  source: "",
  group: "client",
  page: 1
};

type PreviewState = { target: RestoreTarget; result: RestoreResponse; inDialog: boolean };
type OpenClient = { id: number; name: string | null };

const toggleIn = <T,>(prev: Set<T>, id: T): Set<T> => {
  const next = new Set(prev);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

const setMany = <T,>(prev: Set<T>, ids: T[], on: boolean): Set<T> => {
  const next = new Set(prev);
  for (const id of ids) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next;
};

export function AssignmentHistoryWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const canRestore = usePermissions().has("clients.istoriya.restore");
  const qc = useQueryClient();
  const [filters, setFilters] = useState<HistoryFilters>(INITIAL_FILTERS);
  const deferred = useDeferredValue(filters);
  const [selBatches, setSelBatches] = useState<Set<string>>(new Set());
  const [selClients, setSelClients] = useState<Set<number>>(new Set());
  const [openClient, setOpenClient] = useState<OpenClient | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["clients", "assignment-history", tenantSlug, deferred],
    queryFn: () => fetchAssignmentHistory(tenantSlug!, deferred),
    enabled: Boolean(tenantSlug),
    placeholderData: (prev) => prev
  });

  const data = listQ.data;
  const byClient = (filters.group ?? "client") === "client";
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / HISTORY_PAGE_SIZE));
  const selectedCount = byClient ? selClients.size : selBatches.size;
  const empty = data != null && !listQ.isFetching && data.total === 0;
  const dialogFilters: HistoryFilters = { ...deferred, q: undefined, group: undefined };

  const resetSelection = () => {
    setSelBatches(new Set());
    setSelClients(new Set());
    setPreview(null);
  };
  const patchFilters = (patch: Partial<HistoryFilters>) => {
    setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
    resetSelection();
  };

  const clientsTarget = (ids: number[]) => clientsRestoreTarget(ids, deferred);

  const previewMut = useMutation({
    mutationFn: (v: { target: RestoreTarget; inDialog: boolean }) =>
      restoreAssignmentHistory(tenantSlug!, v.target, true),
    onSuccess: (result, v) => {
      setStatus(null);
      setPreview({ ...v, result });
    },
    onError: (e) => setStatus(`Ошибка: ${getUserFacingError(e, "Не удалось проверить")}`)
  });

  const restoreMut = useMutation({
    mutationFn: (target: RestoreTarget) => restoreAssignmentHistory(tenantSlug!, target, false),
    onSuccess: (res) => {
      resetSelection();
      setStatus(`Восстановлено: ${res.summary.restored}. Пропущено: ${res.summary.skipped}.`);
      void qc.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (e) => setStatus(`Ошибка: ${getUserFacingError(e, "Не удалось восстановить")}`)
  });

  const busy = previewMut.isPending || restoreMut.isPending;

  const panel = preview ? (
    <AssignmentHistoryRestorePanel
      key={JSON.stringify(preview.target)}
      preview={preview.result}
      pending={restoreMut.isPending}
      onConfirm={() => restoreMut.mutate(preview.target)}
      onCancel={() => setPreview(null)}
    />
  ) : null;

  const previewSelected = () =>
    previewMut.mutate({
      target: byClient ? clientsTarget([...selClients]) : { batch_ids: [...selBatches] },
      inDialog: false
    });

  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-base font-semibold text-slate-900">История изменений клиентов</h1>
        <AssignmentHistoryCards summary={data?.summary} />
        <div className="ml-auto flex items-center gap-2">
          {status ? (
            <span
              className={cn(
                "text-xs",
                status.startsWith("Ошибка") ? "text-red-700" : "text-emerald-700"
              )}
            >
              {status}
            </span>
          ) : null}
          {canRestore ? (
            <Button
              type="button"
              size="sm"
              disabled={busy || selectedCount === 0}
              onClick={previewSelected}
            >
              <RotateCcw className="mr-1 size-3.5" />
              {previewMut.isPending && !preview ? "Проверка…" : `Вернуть (${selectedCount})`}
            </Button>
          ) : null}
        </div>
      </div>

      <AssignmentHistoryFilters
        value={filters}
        actors={data?.facets.actors ?? []}
        agents={data?.facets.agents ?? []}
        onChange={patchFilters}
      />

      {preview && !preview.inDialog ? panel : null}

      {listQ.isError ? (
        <p className="text-sm text-red-700">
          {getUserFacingError(listQ.error, "Не удалось загрузить историю")}
        </p>
      ) : null}

      {byClient ? (
        <AssignmentHistoryClients
          items={data?.clients ?? []}
          names={data?.names ?? {}}
          selected={selClients}
          selectable={canRestore}
          onToggle={(id) => setSelClients((p) => toggleIn(p, id))}
          onToggleAll={(ids, on) => setSelClients((p) => setMany(p, ids, on))}
          onOpen={(c) => {
            setPreview(null);
            setOpenClient({ id: c.client_id, name: c.client_name });
          }}
        />
      ) : (
        <AssignmentHistoryUnits
          units={data?.units ?? []}
          selected={selBatches}
          selectable={canRestore}
          onToggle={(id) => setSelBatches((p) => toggleIn(p, id))}
          onToggleAll={(ids, on) => setSelBatches((p) => setMany(p, ids, on))}
          onOpenClient={(id, name) => {
            setPreview(null);
            setOpenClient({ id, name });
          }}
        />
      )}
      {empty ? <p className="text-sm text-slate-500">За выбранный период изменений нет.</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <SourceLegend />
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Назад"
            disabled={filters.page <= 1}
            onClick={() => patchFilters({ page: filters.page - 1 })}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="px-1 tabular-nums">
            {filters.page} / {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Вперёд"
            disabled={filters.page >= pages}
            onClick={() => patchFilters({ page: filters.page + 1 })}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <p className="text-[11px] text-slate-400">
        Изменения из мобильного приложения и автоназначение по территории в историю пока не
        попадают.
      </p>

      {tenantSlug ? (
        <AssignmentHistoryClientDialog
          tenantSlug={tenantSlug}
          client={openClient}
          filters={dialogFilters}
          canRestore={canRestore}
          busy={busy}
          restoreSlot={preview?.inDialog ? panel : null}
          onRestorePoint={(row) =>
            previewMut.mutate({ target: { history_ids: [row.id] }, inDialog: true })
          }
          onRestorePeriod={(id) =>
            previewMut.mutate({ target: clientsTarget([id]), inDialog: true })
          }
          onClose={() => {
            setOpenClient(null);
            if (preview?.inDialog) setPreview(null);
          }}
        />
      ) : null}
    </div>
  );
}
