"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatPersonDisplayName } from "@/lib/person-display";
import { groupKpiMembersByRole, type KpiMemberRolePerson } from "@/components/settings/sales-directions/kpi-member-role-groups";
import { cn } from "@/lib/utils";

export type KpiRolePickerPerson = KpiMemberRolePerson & {
  code: string | null;
};

type Props = {
  people: KpiRolePickerPerson[];
  selected: Set<number>;
  onSelectedChange: (next: Set<number>) => void;
  search: string;
  onSearchChange: (value: string) => void;
  loading?: boolean;
};

export function KpiMemberRolePicker({
  people,
  selected,
  onSelectedChange,
  search,
  onSearchChange,
  loading
}: Props) {
  const [openRoles, setOpenRoles] = useState<Set<string>>(new Set());
  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!q) return people;
    return people.filter((p) => `${p.fio} ${p.code ?? ""} ${p.role_label}`.toLowerCase().includes(q));
  }, [people, q]);

  const groups = useMemo(() => groupKpiMembersByRole(filtered), [filtered]);

  const toggleRoleOpen = (role: string) => {
    setOpenRoles((prev) => {
      const next = new Set(prev);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  };

  const setIds = (ids: number[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onSelectedChange(next);
  };

  return (
    <div className="grid gap-2">
      <Input
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Поиск по коду, ФИО, роли"
        className="h-9 text-xs"
      />
      {loading ? <p className="text-xs text-muted-foreground">Загрузка…</p> : null}
      {!loading && groups.length === 0 ? <p className="text-xs text-muted-foreground">Нет сотрудников</p> : null}
      <div className="max-h-64 overflow-y-auto rounded-md border border-border">
        {groups.map((group) => {
          const ids = group.members.map((m) => m.id);
          const allOn = ids.length > 0 && ids.every((id) => selected.has(id));
          const expanded = Boolean(q) || openRoles.has(group.role);
          return (
            <div key={group.role} className="border-b border-border/60 last:border-b-0">
              <div className="flex items-center gap-2 bg-muted/40 px-2 py-1.5">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-1 text-left text-xs font-medium"
                  onClick={() => toggleRoleOpen(group.role)}
                  aria-expanded={expanded}
                >
                  {expanded ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />}
                  <span className="truncate">{group.label}</span>
                  <span className="text-muted-foreground">({group.members.length})</span>
                </button>
                <input
                  type="checkbox"
                  checked={allOn}
                  onChange={(e) => setIds(ids, e.target.checked)}
                  aria-label={`Выбрать всех: ${group.label}`}
                />
              </div>
              {expanded
                ? group.members.map((person) => (
                    <label
                      key={person.id}
                      className={cn("flex cursor-pointer items-center gap-2 px-3 py-1.5 pl-8 text-xs hover:bg-muted/30")}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(person.id)}
                        onChange={(e) => setIds([person.id], e.target.checked)}
                      />
                      <span className="truncate">{formatPersonDisplayName({ fio: person.fio })}</span>
                    </label>
                  ))
                : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
