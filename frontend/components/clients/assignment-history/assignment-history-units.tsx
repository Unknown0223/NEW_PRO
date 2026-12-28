"use client";

import {
  SECTION_LABELS,
  SOURCE_LABELS,
  type HistoryUnit
} from "@/lib/client-assignment-history-api";
import { chipTime, fullTime, sourceTone } from "@/lib/client-assignment-history-format.pure";
import { cn } from "@/lib/utils";

type Props = {
  units: HistoryUnit[];
  selected: Set<string>;
  selectable: boolean;
  onToggle: (batchId: string) => void;
  onToggleAll: (batchIds: string[], on: boolean) => void;
  onOpenClient: (clientId: number, name: string | null) => void;
};

function statusOf(u: HistoryUnit): { label: string; tone: string } {
  if (u.restorable_rows === 0) {
    return u.approximate
      ? { label: "Старая запись", tone: "bg-slate-100 text-slate-600" }
      : { label: "Только просмотр", tone: "bg-slate-100 text-slate-600" };
  }
  if (u.approximate) return { label: "Частично", tone: "bg-amber-50 text-amber-700" };
  return { label: "Можно восстановить", tone: "bg-emerald-50 text-emerald-700" };
}

/** Ro'yxat: har bir qator — bitta saqlash yoki paket. Ommaviy paketda mijozlar ro'yxati ko'rsatilmaydi. */
export function AssignmentHistoryUnits({
  units,
  selected,
  selectable,
  onToggle,
  onToggleAll,
  onOpenClient
}: Props) {
  const now = new Date();
  const restorableIds = units.filter((u) => u.restorable_rows > 0).map((u) => u.batch_id);
  const allOn = restorableIds.length > 0 && restorableIds.every((id) => selected.has(id));

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-[13px]">
        <thead className="bg-slate-50 text-left text-[11px] text-slate-500 uppercase">
          <tr>
            {selectable ? (
              <th className="w-8 px-2 py-2">
                <input
                  type="checkbox"
                  checked={allOn}
                  onChange={(e) => onToggleAll(restorableIds, e.target.checked)}
                  aria-label="Выбрать все"
                />
              </th>
            ) : null}
            <th className="px-2 py-1">Дата</th>
            <th className="px-2 py-1">Что изменено</th>
            <th className="px-2 py-1">Клиенты</th>
            <th className="px-2 py-1">Кто изменил</th>
            <th className="px-2 py-1">Источник</th>
            <th className="px-2 py-1">Статус</th>
          </tr>
        </thead>
        <tbody>
          {units.map((u) => {
            const st = statusOf(u);
            const single = u.client_count === 1 && u.client_id != null;
            const canSelect = selectable && u.restorable_rows > 0;
            return (
              <tr key={u.batch_id} className="border-t border-slate-100 hover:bg-slate-50">
                {selectable ? (
                  <td className="px-2 py-1">
                    <input
                      type="checkbox"
                      disabled={!canSelect}
                      checked={selected.has(u.batch_id)}
                      onChange={() => onToggle(u.batch_id)}
                      aria-label="Выбрать сохранение"
                    />
                  </td>
                ) : null}
                <td className="px-2 py-1">
                  <span
                    title={`${fullTime(u.created_at)} · ${SOURCE_LABELS[u.source] ?? u.source}`}
                    className={cn(
                      "rounded-md border px-1.5 py-px text-[11px] whitespace-nowrap tabular-nums",
                      sourceTone(u.source)
                    )}
                  >
                    {chipTime(u.created_at, now)}
                  </span>
                </td>
                <td className="px-2 py-1">
                  <div className="flex flex-wrap gap-1">
                    {u.sections.map((s) => (
                      <span
                        key={s}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700"
                      >
                        {SECTION_LABELS[s] ?? s}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-2 py-1">
                  {single ? (
                    <button
                      type="button"
                      className="text-left font-medium text-slate-800 underline decoration-dotted underline-offset-2 hover:text-slate-900"
                      title="Открыть историю клиента"
                      onClick={() => onOpenClient(u.client_id!, u.client_name)}
                    >
                      {u.client_name ?? `#${u.client_id}`}
                    </button>
                  ) : (
                    <span className="text-slate-700">
                      {u.client_count.toLocaleString("ru-RU")} клиентов · {u.rows} изм.
                    </span>
                  )}
                </td>
                <td className="px-2 py-2 text-slate-700">{u.actor_name || "Система"}</td>
                <td className="px-2 py-2 text-slate-700">{SOURCE_LABELS[u.source] ?? u.source}</td>
                <td className="px-2 py-1">
                  <span
                    className={cn(
                      "inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs",
                      st.tone
                    )}
                  >
                    {st.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
