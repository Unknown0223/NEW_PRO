"use client";

import { Input } from "@/components/ui/input";
import {
  SOURCE_LABELS,
  type HistoryFacet,
  type HistoryFilters,
  type HistorySource
} from "@/lib/client-assignment-history-api";

const selectClass = "h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-800";

type Props = {
  value: HistoryFilters;
  actors: HistoryFacet[];
  agents: HistoryFacet[];
  onChange: (patch: Partial<HistoryFilters>) => void;
};

export function AssignmentHistoryFilters({ value, actors, agents, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-xs text-slate-600">
        Период с
        <Input
          type="date"
          className="h-9 w-40"
          value={value.from}
          onChange={(e) => onChange({ from: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-slate-600">
        по
        <Input
          type="date"
          className="h-9 w-40"
          value={value.to}
          onChange={(e) => onChange({ to: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-slate-600">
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
      <label className="flex flex-col gap-1 text-xs text-slate-600">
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
      <label className="flex flex-col gap-1 text-xs text-slate-600">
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
      <label className="flex flex-col gap-1 text-xs text-slate-600">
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
      <label className="flex flex-col gap-1 text-xs text-slate-600">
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
