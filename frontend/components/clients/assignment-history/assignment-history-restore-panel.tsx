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
    <div className="flex flex-col gap-1.5 rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] text-slate-800">
          Вернуть: <b>{summary.ok}</b> из {summary.total}
          {summary.skipped > 0 ? (
            <>
              {" "}
              · пропуск: <b>{summary.skipped}</b>
            </>
          ) : null}
          {withLater > 0 ? (
            <span className="ml-2 text-amber-800">
              у {withLater} есть более поздние изменения — они тоже отменятся
            </span>
          ) : null}
        </div>
        <div className="flex gap-1.5">
          <Button type="button" variant="outline" size="xs" onClick={onCancel} disabled={pending}>
            Отмена
          </Button>
          <Button
            type="button"
            size="xs"
            onClick={onConfirm}
            disabled={pending || summary.ok === 0 || !acknowledged}
          >
            {pending ? "Восстановление…" : `Подтвердить (${summary.ok})`}
          </Button>
        </div>
      </div>

      <label className="flex items-start gap-1.5 text-amber-900">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />
        <span>
          Понимаю: возвращаются только поля клиента (команда, территория, категории, долг, склад и
          касса, лимит, тип цены, активность, теги). Заказы и платежи <b>не меняются</b>. Возврат
          тоже попадёт в историю.
        </span>
      </label>

      {shown.length > 0 || units.length > DETAIL_LIMIT ? (
        <ul className="max-h-40 space-y-0.5 overflow-y-auto">
          {units.length > DETAIL_LIMIT && skipped.length === 0 ? (
            <li className="text-slate-600">Все {units.length} позиций будут возвращены.</li>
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
      ) : null}
    </div>
  );
}
