"use client";

import {
  SECTION_LABELS,
  SOURCE_LABELS,
  type HistoryClientItem,
  type HistoryEvent
} from "@/lib/client-assignment-history-api";
import {
  chipTime,
  fullTime,
  sourceTone,
  splitChips
} from "@/lib/client-assignment-history-format.pure";
import { cn } from "@/lib/utils";
import { ChevronRight } from "lucide-react";

const TIME_CHIPS = 6;
const SECTION_CHIPS = 3;

type Props = {
  items: HistoryClientItem[];
  names: Record<string, string>;
  selected: Set<number>;
  selectable: boolean;
  onToggle: (clientId: number) => void;
  onToggleAll: (clientIds: number[], on: boolean) => void;
  onOpen: (item: HistoryClientItem) => void;
};

function eventTitle(e: HistoryEvent, names: Record<string, string>): string {
  const actor = e.actor_user_id != null ? names[`user:${e.actor_user_id}`] : null;
  const parts = [
    fullTime(e.created_at),
    SOURCE_LABELS[e.source] ?? e.source,
    actor || "Система",
    e.sections.map((s) => SECTION_LABELS[s] ?? s).join(", ")
  ];
  if (e.client_count > 1) parts.push(`в пакете ${e.client_count} клиентов`);
  return parts.join(" · ");
}

/** «По клиентам»: bitta mijoz — bitta qator; vaqtlar manba rangidagi chiplarda. */
export function AssignmentHistoryClients({
  items,
  names,
  selected,
  selectable,
  onToggle,
  onToggleAll,
  onOpen
}: Props) {
  const now = new Date();
  const restorableIds = items.filter((c) => c.restorable_rows > 0).map((c) => c.client_id);
  const allOn = restorableIds.length > 0 && restorableIds.every((id) => selected.has(id));

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-[13px]">
        <thead className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase">
          <tr>
            {selectable ? (
              <th className="w-7 px-2 py-1.5">
                <input
                  type="checkbox"
                  checked={allOn}
                  onChange={(e) => onToggleAll(restorableIds, e.target.checked)}
                  aria-label="Выбрать всех"
                />
              </th>
            ) : null}
            <th className="px-2 py-1.5 font-medium">Клиент</th>
            <th className="px-2 py-1.5 font-medium">Разделы</th>
            <th className="px-2 py-1.5 font-medium">Когда менялось</th>
            <th className="w-6 px-1 py-1.5" />
          </tr>
        </thead>
        <tbody>
          {items.map((c) => {
            const secs = splitChips(c.sections, SECTION_CHIPS, 0);
            const evs = splitChips(c.events, TIME_CHIPS, c.more_events);
            const canSelect = selectable && c.restorable_rows > 0;
            return (
              <tr
                key={c.client_id}
                className={cn(
                  "cursor-pointer border-t border-slate-100 hover:bg-slate-50",
                  selected.has(c.client_id) && "bg-sky-50/60"
                )}
                onClick={() => onOpen(c)}
              >
                {selectable ? (
                  <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      disabled={!canSelect}
                      checked={selected.has(c.client_id)}
                      onChange={() => onToggle(c.client_id)}
                      aria-label="Выбрать клиента"
                    />
                  </td>
                ) : null}
                <td className="max-w-64 px-2 py-1">
                  <div className="truncate font-medium text-slate-900">
                    {c.client_name ?? `#${c.client_id}`}
                  </div>
                </td>
                <td className="px-2 py-1">
                  <div className="flex flex-nowrap gap-1">
                    {secs.shown.map((s) => (
                      <span
                        key={s}
                        className="rounded bg-slate-100 px-1.5 py-px text-[11px] whitespace-nowrap text-slate-700"
                      >
                        {SECTION_LABELS[s] ?? s}
                      </span>
                    ))}
                    {secs.hidden > 0 ? (
                      <span className="text-[11px] text-slate-500">+{secs.hidden}</span>
                    ) : null}
                  </div>
                </td>
                <td className="px-2 py-1">
                  <div className="flex flex-nowrap items-center gap-1">
                    {evs.shown.map((e) => (
                      <span
                        key={e.batch_id}
                        title={eventTitle(e, names)}
                        className={cn(
                          "rounded-md border px-1.5 py-px text-[11px] whitespace-nowrap tabular-nums",
                          sourceTone(e.source)
                        )}
                      >
                        {chipTime(e.created_at, now)}
                      </span>
                    ))}
                    {evs.hidden > 0 ? (
                      <span className="text-[11px] whitespace-nowrap text-slate-500">
                        +{evs.hidden}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-1 py-1 text-slate-400">
                  <ChevronRight className="size-4" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Rang legendasi: qaysi rang qaysi manba. */
export function SourceLegend() {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
      {(Object.keys(SOURCE_LABELS) as Array<keyof typeof SOURCE_LABELS>).map((k) => (
        <span key={k} className={cn("rounded-md border px-1.5 py-px", sourceTone(k))}>
          {SOURCE_LABELS[k]}
        </span>
      ))}
    </div>
  );
}
