"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  SECTION_LABELS,
  SOURCE_LABELS,
  fetchAssignmentHistory,
  type HistoryFilters,
  type HistoryRow
} from "@/lib/client-assignment-history-api";
import { describeSectionChange, type ChangeLine } from "@/lib/client-assignment-history-diff.pure";
import { chipTime, fullTime, sourceTone } from "@/lib/client-assignment-history-format.pure";
import { getUserFacingError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";

const DIALOG_LIMIT = 200;

type Props = {
  tenantSlug: string;
  client: { id: number; name: string | null } | null;
  filters: HistoryFilters;
  canRestore: boolean;
  busy: boolean;
  /** Tiklash oldindan ko'rish paneli — modal ichida ko'rsatiladi. */
  restoreSlot: ReactNode;
  onRestorePoint: (row: HistoryRow) => void;
  onRestorePeriod: (clientId: number) => void;
  onClose: () => void;
};

function statusDot(r: HistoryRow): { tone: string; title: string } {
  if (r.source === "restore") return { tone: "bg-emerald-500", title: "Восстановление" };
  if (!r.restorable) return { tone: "bg-slate-300", title: "Только просмотр" };
  if (r.later_count > 0) return { tone: "bg-amber-500", title: `Позже изменено: ${r.later_count}` };
  return { tone: "bg-sky-500", title: "Можно вернуть" };
}

function LineText({ line }: { line: ChangeLine }) {
  return (
    <>
      <span className="text-slate-500">{line.label}:</span>{" "}
      <span className="text-red-700 line-through decoration-red-300">{line.from}</span>
      {" → "}
      <span className="text-emerald-700">{line.to}</span>
    </>
  );
}

function ChangeItem({
  row,
  names,
  canRestore,
  busy,
  onRestore
}: {
  row: HistoryRow;
  names: Record<string, string>;
  canRestore: boolean;
  busy: boolean;
  onRestore: () => void;
}) {
  const [open, setOpen] = useState(false);
  const lines = describeSectionChange(row.section, row.before, row.after, names);
  const dot = statusDot(row);
  const more = lines.length > 1;
  return (
    <li className="px-3 py-1.5">
      <div className="flex items-center gap-2">
        <span
          title={`${fullTime(row.created_at)} · ${SOURCE_LABELS[row.source] ?? row.source}`}
          className={cn(
            "shrink-0 rounded-md border px-1.5 py-px text-[11px] tabular-nums",
            sourceTone(row.source)
          )}
        >
          {chipTime(row.created_at)}
        </span>
        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px text-[11px] text-slate-700">
          {SECTION_LABELS[row.section] ?? row.section}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px]">
          {lines[0] ? (
            <LineText line={lines[0]} />
          ) : (
            <span className="text-slate-400">без изменений</span>
          )}
        </span>
        <span className="hidden shrink-0 text-[11px] text-slate-500 sm:inline">
          {row.actor_name || "Система"}
        </span>
        <span className={cn("size-2 shrink-0 rounded-full", dot.tone)} title={dot.title} />
        {more ? (
          <button
            type="button"
            className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-100"
            title={open ? "Свернуть" : `Ещё ${lines.length - 1}`}
            onClick={() => setOpen((v) => !v)}
          >
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
        ) : null}
        {canRestore && row.restorable ? (
          <button
            type="button"
            disabled={busy}
            className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40"
            title="Вернуть состояние до этого изменения"
            onClick={onRestore}
          >
            <RotateCcw className="size-3.5" />
          </button>
        ) : null}
      </div>
      {open ? (
        <ul className="mt-1 ml-1 space-y-0.5 border-l border-slate-200 pl-2 text-xs">
          {lines.slice(1).map((l, i) => (
            <li key={i}>
              <LineText line={l} />
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/** Bitta mijoz tarixi — modal oynada, har bir o'zgarish bir qatorda. */
export function AssignmentHistoryClientDialog({
  tenantSlug,
  client,
  filters,
  canRestore,
  busy,
  restoreSlot,
  onRestorePoint,
  onRestorePeriod,
  onClose
}: Props) {
  const q = useQuery({
    queryKey: ["clients", "assignment-history", tenantSlug, "client", client?.id, filters],
    queryFn: () =>
      fetchAssignmentHistory(tenantSlug, {
        ...filters,
        client_id: client!.id,
        page: 1,
        limit: DIALOG_LIMIT
      }),
    enabled: client != null
  });
  const rows = q.data?.rows ?? [];
  const restorable = rows.filter((r) => r.restorable).length;

  return (
    <Dialog open={client != null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[85vh] gap-2 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="gap-0.5 border-b border-slate-100 px-3 pt-3 pb-2 pr-10">
          <DialogTitle className="truncate text-sm font-semibold">
            {client?.name ?? `#${client?.id ?? ""}`}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {filters.from} — {filters.to} · изменений: {q.data?.total ?? "…"}. Значок ↺ — вернуть
            состояние до изменения.
          </DialogDescription>
        </DialogHeader>

        {restoreSlot ? <div className="px-3">{restoreSlot}</div> : null}

        <div className="min-h-24 overflow-y-auto">
          {q.isError ? (
            <p className="px-3 py-3 text-sm text-red-700">
              {getUserFacingError(q.error, "Не удалось загрузить историю")}
            </p>
          ) : q.isLoading ? (
            <p className="px-3 py-3 text-sm text-slate-500">Загрузка…</p>
          ) : rows.length === 0 ? (
            <p className="px-3 py-3 text-sm text-slate-500">За выбранный период изменений нет.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((r) => (
                <ChangeItem
                  key={r.id}
                  row={r}
                  names={q.data?.names ?? {}}
                  canRestore={canRestore}
                  busy={busy}
                  onRestore={() => onRestorePoint(r)}
                />
              ))}
            </ul>
          )}
          {(q.data?.total ?? 0) > rows.length ? (
            <p className="px-3 py-2 text-xs text-slate-500">
              Показаны последние {rows.length}. Сузьте период, чтобы увидеть остальные.
            </p>
          ) : null}
        </div>

        {canRestore && client ? (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-3 py-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || restorable === 0}
              onClick={() => onRestorePeriod(client.id)}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Вернуть всё за период
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
