"use client";

import { describeAssignmentChange } from "@/lib/client-assignment-history-diff.pure";
import { SOURCE_LABELS, type HistoryItem } from "@/lib/client-assignment-history-api";
import { cn } from "@/lib/utils";

type Props = {
  items: HistoryItem[];
  names: Record<string, string>;
  selected: Set<number>;
  selectable: boolean;
  onToggle: (id: number) => void;
  onToggleAll: (ids: number[], on: boolean) => void;
  onBatch: (batchId: string) => void;
};

function statusOf(it: HistoryItem): { label: string; tone: string } {
  if (it.source === "restore") return { label: "Восстановление", tone: "bg-sky-50 text-sky-700" };
  if (it.approximate || it.before == null)
    return { label: "Только просмотр", tone: "bg-slate-100 text-slate-600" };
  if (it.has_later) return { label: "Изменён позже", tone: "bg-amber-50 text-amber-700" };
  return { label: "Можно восстановить", tone: "bg-emerald-50 text-emerald-700" };
}

const fmt = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "Asia/Tashkent"
});

export function AssignmentHistoryTable({
  items,
  names,
  selected,
  selectable,
  onToggle,
  onToggleAll,
  onBatch
}: Props) {
  const ids = items.map((i) => i.id);
  const allOn = ids.length > 0 && ids.every((id) => selected.has(id));
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs text-slate-500">
          <tr>
            {selectable ? (
              <th className="w-8 px-2 py-2">
                <input
                  type="checkbox"
                  checked={allOn}
                  onChange={(e) => onToggleAll(ids, e.target.checked)}
                  aria-label="Выбрать все"
                />
              </th>
            ) : null}
            <th className="px-2 py-2">Дата</th>
            <th className="px-2 py-2">Клиент</th>
            <th className="px-2 py-2">Было → стало</th>
            <th className="px-2 py-2">Кто изменил</th>
            <th className="px-2 py-2">Источник</th>
            <th className="px-2 py-2">Статус</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => {
            const lines = describeAssignmentChange(it.before, it.after, names);
            const st = statusOf(it);
            return (
              <tr key={it.id} className="border-t border-slate-100 align-top">
                {selectable ? (
                  <td className="px-2 py-2">
                    <input
                      type="checkbox"
                      checked={selected.has(it.id)}
                      onChange={() => onToggle(it.id)}
                      aria-label="Выбрать"
                    />
                  </td>
                ) : null}
                <td className="whitespace-nowrap px-2 py-2 tabular-nums text-slate-600">
                  {fmt.format(new Date(it.created_at))}
                </td>
                <td className="px-2 py-2 font-medium text-slate-800">
                  {it.client_name ?? `#${it.client_id}`}
                </td>
                <td className="px-2 py-2">
                  {lines.length === 0 ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    <ul className="space-y-0.5">
                      {lines.map((l, i) => (
                        <li key={i} className="text-[13px]">
                          <span className="text-slate-500">
                            Напр. {l.slot} · {l.field}:
                          </span>{" "}
                          <span className="text-red-700 line-through decoration-red-300">
                            {l.from}
                          </span>
                          {" → "}
                          <span className="text-emerald-700">{l.to}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-2 py-2 text-slate-700">{it.actor_name || "Система"}</td>
                <td className="px-2 py-2">
                  <button
                    type="button"
                    className="text-left text-slate-700 underline decoration-dotted underline-offset-2 hover:text-slate-900"
                    title="Показать все изменения этого сохранения"
                    onClick={() => onBatch(it.batch_id)}
                  >
                    {SOURCE_LABELS[it.source] ?? it.source}
                  </button>
                </td>
                <td className="px-2 py-2">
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
