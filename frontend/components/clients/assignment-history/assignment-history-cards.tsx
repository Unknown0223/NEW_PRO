import type { HistorySummary } from "@/lib/client-assignment-history-api";

const CARDS: Array<{ key: keyof HistorySummary; label: string }> = [
  { key: "changes", label: "Изменений" },
  { key: "clients", label: "Клиентов затронуто" },
  { key: "actors", label: "Кто менял" },
  { key: "batches", label: "Сохранений (пакетов)" },
  { key: "agents_removed", label: "Откреплений агента" },
  { key: "restorable", label: "Можно восстановить" }
];

export function AssignmentHistoryCards({ summary }: { summary: HistorySummary | undefined }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {CARDS.map((c) => (
        <div
          key={c.key}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm"
        >
          <div className="text-xs text-slate-500">{c.label}</div>
          <div className="text-xl font-semibold tabular-nums text-slate-900">
            {summary ? summary[c.key].toLocaleString("ru-RU") : "…"}
          </div>
        </div>
      ))}
    </div>
  );
}
