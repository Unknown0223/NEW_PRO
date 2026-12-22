import type { HistorySummary } from "@/lib/client-assignment-history-api";

const STATS: Array<{ key: keyof HistorySummary; label: string; tone: string }> = [
  { key: "clients", label: "клиентов", tone: "text-slate-900" },
  { key: "changes", label: "изменений", tone: "text-slate-900" },
  { key: "batches", label: "сохранений", tone: "text-slate-900" },
  { key: "actors", label: "кто менял", tone: "text-slate-900" },
  { key: "agents_removed", label: "откреплений агента", tone: "text-red-700" },
  { key: "restorable", label: "можно вернуть", tone: "text-emerald-700" }
];

/** Ixcham statistika qatori (kartochkalar o'rniga). */
export function AssignmentHistoryCards({ summary }: { summary: HistorySummary | undefined }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs">
      {STATS.map((s) => (
        <span
          key={s.key}
          className="inline-flex items-baseline gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5"
        >
          <b className={`tabular-nums ${s.tone}`}>
            {summary ? summary[s.key].toLocaleString("ru-RU") : "…"}
          </b>
          <span className="text-slate-500">{s.label}</span>
        </span>
      ))}
    </div>
  );
}
