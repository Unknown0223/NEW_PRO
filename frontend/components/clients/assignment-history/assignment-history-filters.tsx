"use client";

import { Input } from "@/components/ui/input";
import {
  HISTORY_SECTIONS,
  SECTION_LABELS,
  SOURCE_LABELS,
  type HistoryFacet,
  type HistoryFilters,
  type HistorySource,
  type HistorySection
} from "@/lib/client-assignment-history-api";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";

const selectClass =
  "h-8 max-w-44 rounded-md border border-slate-300 bg-white px-1.5 text-xs text-slate-800";

type Props = {
  value: HistoryFilters;
  actors: HistoryFacet[];
  agents: HistoryFacet[];
  onChange: (patch: Partial<HistoryFilters>) => void;
};

const GROUPS: Array<{ id: NonNullable<HistoryFilters["group"]>; label: string }> = [
  { id: "client", label: "По клиентам" },
  { id: "batch", label: "По сохранениям" }
];

/** Bir qatorli ixcham filtrlar: yorliqlar o'rniga «Все …» variantlari. */
export function AssignmentHistoryFilters({ value, actors, agents, onChange }: Props) {
  const group = value.group ?? "client";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-xs">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={cn(
              "rounded px-2 py-1",
              group === g.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
            )}
            onClick={() => onChange({ group: g.id })}
          >
            {g.label}
          </button>
        ))}
      </div>
      <Input
        type="date"
        aria-label="Период с"
        className="h-8 w-34 text-xs"
        value={value.from}
        onChange={(e) => onChange({ from: e.target.value })}
      />
      <span className="text-xs text-slate-400">—</span>
      <Input
        type="date"
        aria-label="Период по"
        className="h-8 w-34 text-xs"
        value={value.to}
        onChange={(e) => onChange({ to: e.target.value })}
      />
      <select
        aria-label="Раздел"
        className={selectClass}
        value={value.section ?? ""}
        onChange={(e) => onChange({ section: e.target.value as HistorySection | "" })}
      >
        <option value="">Все разделы</option>
        {HISTORY_SECTIONS.map((s) => (
          <option key={s} value={s}>
            {SECTION_LABELS[s]}
          </option>
        ))}
      </select>
      <select
        aria-label="Кто изменил"
        className={selectClass}
        value={value.actor_user_id ?? ""}
        onChange={(e) => onChange({ actor_user_id: e.target.value })}
      >
        <option value="">Кто изменил: все</option>
        {actors.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name || "—"}
          </option>
        ))}
      </select>
      <select
        aria-label="Агент"
        className={selectClass}
        value={value.agent_id ?? ""}
        onChange={(e) => onChange({ agent_id: e.target.value })}
      >
        <option value="">Агент: все</option>
        {agents.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name || "—"}
          </option>
        ))}
      </select>
      <select
        aria-label="Изменение агента"
        className={selectClass}
        value={value.change ?? "any"}
        onChange={(e) => onChange({ change: e.target.value as HistoryFilters["change"] })}
      >
        <option value="any">Агент: любое</option>
        <option value="removed">Агент откреплён</option>
        <option value="added">Агент прикреплён</option>
      </select>
      <select
        aria-label="Источник"
        className={selectClass}
        value={value.source ?? ""}
        onChange={(e) => onChange({ source: e.target.value as HistorySource | "" })}
      >
        <option value="">Источник: все</option>
        {(Object.keys(SOURCE_LABELS) as HistorySource[]).map((k) => (
          <option key={k} value={k}>
            {SOURCE_LABELS[k]}
          </option>
        ))}
      </select>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          aria-label="Клиент"
          className="h-8 w-48 pl-7 text-xs"
          placeholder="Поиск клиента"
          value={value.q ?? ""}
          onChange={(e) => onChange({ q: e.target.value })}
        />
      </div>
    </div>
  );
}
