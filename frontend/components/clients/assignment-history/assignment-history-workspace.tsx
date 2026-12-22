"use client";

import { AssignmentHistoryCards } from "@/components/clients/assignment-history/assignment-history-cards";
import { AssignmentHistoryFilters } from "@/components/clients/assignment-history/assignment-history-filters";
import { AssignmentHistoryRestorePanel } from "@/components/clients/assignment-history/assignment-history-restore-panel";
import { AssignmentHistoryTimeline } from "@/components/clients/assignment-history/assignment-history-timeline";
import { AssignmentHistoryUnits } from "@/components/clients/assignment-history/assignment-history-units";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/auth-store";
import {
  HISTORY_PAGE_SIZE,
  fetchAssignmentHistory,
  restoreAssignmentHistory,
  type HistoryFilters,
  type HistoryRow,
  type RestoreResponse,
  type RestoreTarget
} from "@/lib/client-assignment-history-api";
import { getUserFacingError } from "@/lib/error-utils";
import { usePermissions } from "@/lib/use-permissions";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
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
  page: 1
};

type PreviewState = { target: RestoreTarget; result: RestoreResponse };

export function AssignmentHistoryWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const canRestore = usePermissions().has("clients.istoriya.restore");
  const qc = useQueryClient();
  const [filters, setFilters] = useState<HistoryFilters>(INITIAL_FILTERS);
  const deferred = useDeferredValue(filters);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["clients", "assignment-history", tenantSlug, deferred],
    queryFn: () => fetchAssignmentHistory(tenantSlug!, deferred),
    enabled: Boolean(tenantSlug),
    placeholderData: (prev) => prev
  });

  const data = listQ.data;
  const rowMode = filters.client_id != null;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / HISTORY_PAGE_SIZE));
  const timelineRows: HistoryRow[] = rowMode ? (data?.rows ?? []) : [];
  const timelineName = timelineRows[0]?.client_name ?? null;

  const resetSelection = () => {
    setSelected(new Set());
    setPreview(null);
  };
  const patchFilters = (patch: Partial<HistoryFilters>) => {
    setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
    resetSelection();
  };

  const previewMut = useMutation({
    mutationFn: (target: RestoreTarget) => restoreAssignmentHistory(tenantSlug!, target, true),
    onSuccess: (result, target) => {
      setStatus(null);
      setPreview({ target, result });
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

  const toggleBatch = (batchId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(batchId)) next.delete(batchId);
      else next.add(batchId);
      return next;
    });

  const toggleAll = (batchIds: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of batchIds) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  return (
    <div className="flex flex-col gap-4 p-4">
      <PageHeader
        className="border-0 pb-0"
        title="История изменений клиентов"
        description="Изменения полей клиента по разделам: команда, территория, категории, долг, склад и касса, лимит, теги и др. Можно вернуть прежнее состояние — одного клиента, нескольких или целое сохранение."
        meta={
          status ? (
            <p
              className={cn(
                "text-sm",
                status.startsWith("Ошибка") ? "text-red-700" : "text-emerald-700"
              )}
            >
              {status}
            </p>
          ) : null
        }
        actions={
          canRestore && !rowMode ? (
            <Button
              type="button"
              size="sm"
              disabled={busy || selected.size === 0}
              onClick={() => previewMut.mutate({ batch_ids: [...selected] })}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              {previewMut.isPending ? "Проверка…" : `Проверить восстановление (${selected.size})`}
            </Button>
          ) : null
        }
      />

      <AssignmentHistoryFilters
        value={filters}
        actors={data?.facets.actors ?? []}
        agents={data?.facets.agents ?? []}
        onChange={patchFilters}
      />

      <AssignmentHistoryCards summary={data?.summary} />

      {preview ? (
        <AssignmentHistoryRestorePanel
          preview={preview.result}
          pending={restoreMut.isPending}
          onConfirm={() => restoreMut.mutate(preview.target)}
          onCancel={() => setPreview(null)}
        />
      ) : null}

      {listQ.isError ? (
        <p className="text-sm text-red-700">
          {getUserFacingError(listQ.error, "Не удалось загрузить историю")}
        </p>
      ) : null}

      {filters.client_id != null ? (
        <AssignmentHistoryTimeline
          clientId={filters.client_id}
          clientName={timelineName}
          rows={timelineRows}
          names={data?.names ?? {}}
          canRestore={canRestore}
          busy={busy}
          onRestorePoint={(row) => previewMut.mutate({ history_ids: [row.id] })}
          onClose={() => patchFilters({ client_id: undefined })}
        />
      ) : (
        <>
          <AssignmentHistoryUnits
            units={data?.units ?? []}
            selected={selected}
            selectable={canRestore}
            onToggle={toggleBatch}
            onToggleAll={toggleAll}
            onOpenClient={(clientId) => patchFilters({ client_id: clientId })}
          />
          {data && data.units.length === 0 && !listQ.isFetching ? (
            <p className="text-sm text-slate-500">За выбранный период изменений нет.</p>
          ) : null}
        </>
      )}

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          Изменения, сделанные через мобильное приложение и автоназначение по территории, в историю
          пока не попадают.
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={filters.page <= 1}
            onClick={() => patchFilters({ page: filters.page - 1 })}
          >
            Назад
          </Button>
          <span className="tabular-nums">
            {filters.page} / {pages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={filters.page >= pages}
            onClick={() => patchFilters({ page: filters.page + 1 })}
          >
            Вперёд
          </Button>
        </div>
      </div>
    </div>
  );
}
