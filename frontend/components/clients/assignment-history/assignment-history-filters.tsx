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

const selectClass = "h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-800";
const labelClass = "flex flex-col gap-1 text-xs text-slate-600";

type Props = {
  value: HistoryFilters;
  actors: HistoryFacet[];
  agents: HistoryFacet[];
  onChange: (patch: Partial<HistoryFilters>) => void;
};

export function AssignmentHistoryFilters({ value, actors, agents, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className={labelClass}>
        Период с
        <Input
          type="date"
          className="h-9 w-40"
          value={value.from}
          onChange={(e) => onChange({ from: e.target.value })}
        />
      </label>
      <label className={labelClass}>
        по
        <Input
          type="date"
          className="h-9 w-40"
          value={value.to}
          onChange={(e) => onChange({ to: e.target.value })}
        />
      </label>
      <label className={labelClass}>
        Раздел
        <select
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
      </label>
      <label className={labelClass}>
        Кто изменил
        <select
          className={selectClass}
          value={value.actor_user_id ?? ""}
          onChange={(e) => onChange({ actor_user_id: e.target.value })}
        >
          <option value="">Все</option>
          {actors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name || "—"}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Агент
        <select
          className={selectClass}
          value={value.agent_id ?? ""}
          onChange={(e) => onChange({ agent_id: e.target.value })}
        >
          <option value="">Все</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name || "—"}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Изменение агента
        <select
          className={selectClass}
          value={value.change ?? "any"}
          onChange={(e) => onChange({ change: e.target.value as HistoryFilters["change"] })}
        >
          <option value="any">Любое</option>
          <option value="removed">Агент откреплён</option>
          <option value="added">Агент прикреплён</option>
        </select>
      </label>
      <label className={labelClass}>
        Источник
        <select
          className={selectClass}
          value={value.source ?? ""}
          onChange={(e) => onChange({ source: e.target.value as HistorySource | "" })}
        >
          <option value="">Все</option>
          {(Object.keys(SOURCE_LABELS) as HistorySource[]).map((k) => (
            <option key={k} value={k}>
              {SOURCE_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Клиент
        <Input
          className="h-9 w-56"
          placeholder="Название клиента"
          value={value.q ?? ""}
          onChange={(e) => onChange({ q: e.target.value })}
        />
      </label>
    </div>
  );
}
