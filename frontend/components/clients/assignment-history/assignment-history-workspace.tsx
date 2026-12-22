"use client";

import { AssignmentHistoryCards } from "@/components/clients/assignment-history/assignment-history-cards";
import { AssignmentHistoryFilters } from "@/components/clients/assignment-history/assignment-history-filters";
import { AssignmentHistoryRestorePanel } from "@/components/clients/assignment-history/assignment-history-restore-panel";
import { AssignmentHistoryTable } from "@/components/clients/assignment-history/assignment-history-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/auth-store";
import {
  HISTORY_PAGE_SIZE,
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
import { RotateCcw } from "lucide-react";
import { useDeferredValue, useState } from "react";

function tashkentYmd(offsetDays = 0): string {
  return new Date(Date.now() + 5 * 3_600_000 - offsetDays * 86_400_000).toISOString().slice(0, 10);
}

export function AssignmentHistoryWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const canRestore = usePermissions().has("clients.istoriya.restore");
  const qc = useQueryClient();
  const [filters, setFilters] = useState<HistoryFilters>(() => ({
    from: tashkentYmd(7),
    to: tashkentYmd(),
    change: "any",
    source: "",
    page: 1
  }));
  const deferred = useDeferredValue(filters);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [preview, setPreview] = useState<{ target: RestoreTarget; result: RestoreResponse } | null>(
    null
  );
  const [status, setStatus] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["clients", "assignment-history", tenantSlug, deferred],
    queryFn: () => fetchAssignmentHistory(tenantSlug!, deferred),
    enabled: Boolean(tenantSlug),
    placeholderData: (prev) => prev
  });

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
      setStatus(`Восстановлено: ${res.restored}. Пропущено: ${res.skipped}.`);
      void qc.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (e) => setStatus(`Ошибка: ${getUserFacingError(e, "Не удалось восстановить")}`)
  });

  const data = listQ.data;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / HISTORY_PAGE_SIZE));
  const busy = previewMut.isPending || restoreMut.isPending;

  return (
    <div className="flex flex-col gap-4 p-4">
      <PageHeader
        className="border-0 pb-0"
        title="История изменений клиентов"
        description="Изменения привязок клиента: агент, экспедитор, дни визита. Можно выбрать записи и вернуть прежнее состояние."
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
          canRestore ? (
            <div className="flex flex-wrap gap-2">
              {filters.batch_id ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => previewMut.mutate({ batch_id: filters.batch_id! })}
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Восстановить всё сохранение
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                disabled={busy || selected.size === 0}
                onClick={() => previewMut.mutate({ history_ids: [...selected] })}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                {previewMut.isPending ? "Проверка…" : `Восстановить выбранные (${selected.size})`}
              </Button>
            </div>
          ) : null
        }
      />

      <AssignmentHistoryFilters
        value={filters}
        actors={data?.facets.actors ?? []}
        agents={data?.facets.agents ?? []}
        onChange={patchFilters}
      />

      {filters.batch_id ? (
        <div className="flex items-center gap-2 text-sm text-slate-700">
          Показано одно сохранение.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => patchFilters({ batch_id: undefined })}
          >
            Показать все
          </Button>
        </div>
      ) : null}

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

      <AssignmentHistoryTable
        items={data?.items ?? []}
        names={data?.staff_names ?? {}}
        selected={selected}
        selectable={canRestore}
        onToggle={(id) =>
          setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
        onToggleAll={(ids, on) =>
          setSelected((prev) => {
            const next = new Set(prev);
            for (const id of ids) {
              if (on) next.add(id);
              else next.delete(id);
            }
            return next;
          })
        }
        onBatch={(batchId) => patchFilters({ batch_id: batchId })}
      />

      {data && data.items.length === 0 && !listQ.isFetching ? (
        <p className="text-sm text-slate-500">За выбранный период изменений нет.</p>
      ) : null}

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          Изменения из мобильного приложения и автоназначения по территории пока не попадают в
          историю.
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
