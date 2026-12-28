export type KpiMemberRolePerson = {
  id: number;
  fio: string;
  role: string;
  role_label: string;
};

export type KpiMemberRoleGroup<T extends KpiMemberRolePerson> = {
  role: string;
  label: string;
  members: T[];
};

/** Xodimlarni rol bo‘yicha guruhlaydi. Rol nomi bo‘yicha, ichida FIO bo‘yicha. */
export function groupKpiMembersByRole<T extends KpiMemberRolePerson>(people: T[]): KpiMemberRoleGroup<T>[] {
  const map = new Map<string, KpiMemberRoleGroup<T>>();
  for (const person of people) {
    const role = person.role || "other";
    const label = person.role_label.trim() || role;
    const group = map.get(role) ?? { role, label, members: [] };
    group.members.push(person);
    map.set(role, group);
  }
  const groups = [...map.values()];
  for (const group of groups) {
    group.members.sort((a, b) => a.fio.localeCompare(b.fio, "ru"));
  }
  groups.sort((a, b) => a.label.localeCompare(b.label, "ru"));
  return groups;
}
