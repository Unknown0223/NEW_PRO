"use client";

import { Button } from "@/components/ui/button";
import {
  SECTION_LABELS,
  type RestoreResponse,
  type RestoreStatus
} from "@/lib/client-assignment-history-api";
import { cn } from "@/lib/utils";
import { useState } from "react";

const TONE: Record<RestoreStatus, string> = {
  ok: "text-emerald-700",
  restored: "text-emerald-700",
  noop: "text-slate-500",
  changed_since: "text-amber-700",
  approximate: "text-slate-500",
  forbidden: "text-red-700",
  out_of_scope: "text-red-700",
  error: "text-red-700"
};

/** Ro'yxatda ko'rsatiladigan birliklar chegarasi — katta paketda faqat o'tkazib yuborilganlar. */
const DETAIL_LIMIT = 15;

type Props = {
  preview: RestoreResponse;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function AssignmentHistoryRestorePanel({ preview, pending, onConfirm, onCancel }: Props) {
  const [acknowledged, setAcknowledged] = useState(false);
  const { summary, units } = preview;
  const withLater = units.filter((u) => u.status === "ok" && u.later_count > 0).length;
  const skipped = units.filter((u) => u.status !== "ok");
  const shown = units.length <= DETAIL_LIMIT ? units : skipped;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-sky-200 bg-sky-50/60 p-3">
      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        <b>Важно:</b> восстанавливаются только поля клиента (команда, территория, категории, долг,
        склад и касса, лимит, тип цены, активность, теги). Заказы, платежи, долги по документам и
        другие процессы <b>не меняются</b>.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-slate-800">
          Будет восстановлено: <b>{summary.ok}</b> из {summary.total}. Пропущено:{" "}
          <b>{summary.skipped}</b>.
          {withLater > 0 ? (
            <span className="block text-xs text-amber-800">
              У {withLater} позиц. есть более поздние изменения в тех же разделах — они будут
              отменены вместе с возвратом.
            </span>
          ) : null}
          <span className="block text-xs text-slate-500">
            Восстановление тоже попадёт в историю и может быть отменено так же.
          </span>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={pending}>
            Отмена
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onConfirm}
            disabled={pending || summary.ok === 0 || !acknowledged}
          >
            {pending ? "Восстановление…" : `Подтвердить восстановление (${summary.ok})`}
          </Button>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-800">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />
        Понимаю, что восстанавливаются только поля клиента, а заказы и платежи не затрагиваются
      </label>

      <ul className="max-h-64 space-y-0.5 overflow-y-auto text-[13px]">
        {units.length > DETAIL_LIMIT && skipped.length === 0 ? (
          <li className="text-slate-600">
            Все {units.length} позиций будут восстановлены; подробный список скрыт.
          </li>
        ) : null}
        {shown.map((u, i) => (
          <li key={`${u.client_id}-${u.section}-${i}`} className="flex gap-2">
            <span className="min-w-0 flex-1 truncate text-slate-800">
              {u.client_name ?? `#${u.client_id}`} · {SECTION_LABELS[u.section] ?? u.section}
              {u.later_count > 0 ? (
                <span className="ml-1 text-amber-700">(позже: {u.later_count})</span>
              ) : null}
            </span>
            <span className={cn("shrink-0", TONE[u.status])}>{u.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
