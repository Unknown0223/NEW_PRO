"use client";

import { Button } from "@/components/ui/button";
import type { RestoreResponse, RestoreStatus } from "@/lib/client-assignment-history-api";
import { cn } from "@/lib/utils";

const TONE: Record<RestoreStatus, string> = {
  ok: "text-emerald-700",
  noop: "text-slate-500",
  changed_since: "text-amber-700",
  approximate: "text-slate-500",
  out_of_scope: "text-red-700",
  error: "text-red-700"
};

type Props = {
  preview: RestoreResponse;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function AssignmentHistoryRestorePanel({ preview, pending, onConfirm, onCancel }: Props) {
  const ok = preview.items.filter((i) => i.status === "ok").length;
  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-slate-800">
          Будет восстановлено: <b>{ok}</b> из {preview.items.length}. Остальные будут пропущены —
          причина указана ниже.
          <span className="block text-xs text-slate-500">
            Восстанавливаются только привязки (агент, экспедитор, дни визита). Восстановление тоже
            попадёт в историю.
          </span>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={pending}>
            Отмена
          </Button>
          <Button type="button" size="sm" onClick={onConfirm} disabled={pending || ok === 0}>
            {pending ? "Восстановление…" : `Восстановить ${ok}`}
          </Button>
        </div>
      </div>
      <ul className="max-h-64 space-y-0.5 overflow-y-auto text-[13px]">
        {preview.items.map((i) => (
          <li key={i.client_id} className="flex gap-2">
            <span className="min-w-0 flex-1 truncate text-slate-800">
              {i.client_name ?? `#${i.client_id}`}
            </span>
            <span className={cn("shrink-0", TONE[i.status])}>{i.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
