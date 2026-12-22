"use client";

import { Button } from "@/components/ui/button";
import {
  SECTION_LABELS,
  SOURCE_LABELS,
  type HistoryRow
} from "@/lib/client-assignment-history-api";
import { describeSectionChange, type ChangeLine } from "@/lib/client-assignment-history-diff.pure";
import { cn } from "@/lib/utils";
import { RotateCcw } from "lucide-react";
import { useState } from "react";

type Props = {
  clientId: number;
  clientName: string | null;
  rows: HistoryRow[];
  names: Record<string, string>;
  canRestore: boolean;
  busy: boolean;
  onRestorePoint: (row: HistoryRow) => void;
  onClose: () => void;
};

const fmt = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "Asia/Tashkent"
});

const PREVIEW_LINES = 3;

function ChangeList({ lines, expanded }: { lines: ChangeLine[]; expanded: boolean }) {
  if (lines.length === 0) return <span className="text-slate-400">Без изменений в значениях</span>;
  const shown = expanded ? lines : lines.slice(0, PREVIEW_LINES);
  return (
    <ul className="space-y-0.5">
      {shown.map((l, i) => (
        <li key={i} className="text-[13px]">
          <span className="text-slate-500">{l.label}:</span>{" "}
          <span className="text-red-700 line-through decoration-red-300">{l.from}</span>
          {" → "}
          <span className="text-emerald-700">{l.to}</span>
        </li>
      ))}
      {!expanded && lines.length > PREVIEW_LINES ? (
        <li className="text-xs text-slate-500">и ещё {lines.length - PREVIEW_LINES}…</li>
      ) : null}
    </ul>
  );
}

function rowStatus(r: HistoryRow): { label: string; tone: string } {
  if (r.source === "restore") return { label: "Восстановление", tone: "bg-sky-50 text-sky-700" };
  if (!r.restorable) return { label: "Только просмотр", tone: "bg-slate-100 text-slate-600" };
  if (r.later_count > 0)
    return { label: `Позже изменено: ${r.later_count}`, tone: "bg-amber-50 text-amber-700" };
  return { label: "Можно восстановить", tone: "bg-emerald-50 text-emerald-700" };
}

/** Bitta mijozning vaqt chizig'i: har bir o'zgarish alohida, «shu nuqtaga qaytarish» bilan. */
export function AssignmentHistoryTimeline({
  clientId,
  clientName,
  rows,
  names,
  canRestore,
  busy,
  onRestorePoint,
  onClose
}: Props) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            История клиента: {clientName ?? `#${clientId}`}
          </h2>
          <p className="text-xs text-slate-500">
            Каждое изменение по разделам. «Вернуть» — состояние до этого изменения.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Ко всем изменениям
        </Button>
      </header>
      {rows.length === 0 ? (
        <p className="px-3 py-4 text-sm text-slate-500">За выбранный период изменений нет.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => {
            const lines = describeSectionChange(r.section, r.before, r.after, names);
            const st = rowStatus(r);
            const isOpen = expanded.has(r.id);
            return (
              <li key={r.id} className="flex flex-col gap-1 px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="whitespace-nowrap tabular-nums text-slate-600">
                    {fmt.format(new Date(r.created_at))}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
                    {SECTION_LABELS[r.section]}
                  </span>
                  <span className="text-slate-700">{r.actor_name || "Система"}</span>
                  <span className="text-slate-500">{SOURCE_LABELS[r.source] ?? r.source}</span>
                  <span
                    className={cn(
                      "inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs",
                      st.tone
                    )}
                  >
                    {st.label}
                  </span>
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      className="text-xs text-slate-600 underline decoration-dotted underline-offset-2"
                      onClick={() => toggle(r.id)}
                    >
                      {isOpen ? "Свернуть" : "Подробнее"}
                    </button>
                    {canRestore && r.restorable ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => onRestorePoint(r)}
                      >
                        <RotateCcw className="mr-1.5 size-3.5" />
                        Вернуть к этому
                      </Button>
                    ) : null}
                  </div>
                </div>
                <ChangeList lines={lines} expanded={isOpen} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
