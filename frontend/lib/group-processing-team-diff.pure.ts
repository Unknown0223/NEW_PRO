/** «Направления / маршрут» guruh obrabotkasi: faqat o'zgargan slotlar (`agent_assignments_merge`). */

export type TeamSlotLike = {
  /** DB dagi slot raqami; yangi ustunda yo'q */
  slotNo?: number;
  agentId: string;
  expeditorUserId: string;
  weekdays: number[];
};

export type TeamSlotPatch = {
  slot: number;
  agent_id?: number | null;
  expeditor_user_id?: number | null;
  visit_weekdays?: number[];
};

const toId = (v: string): number | null => {
  const n = Number.parseInt(v.trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const days = (d: number[]): number[] => [...new Set(d.filter((x) => x >= 1 && x <= 7))].sort((a, b) => a - b);

const sameDays = (a: number[], b: number[]): boolean => days(a).join(",") === days(b).join(",");

const hasData = (s: TeamSlotLike): boolean => toId(s.agentId) != null || toId(s.expeditorUserId) != null;

const clearPatch = (slot: number): TeamSlotPatch => ({
  slot,
  agent_id: null,
  expeditor_user_id: null,
  visit_weekdays: []
});

/**
 * Asl holat bilan qoralama farqi. Tegilmagan slot va maydonlar yuborilmaydi —
 * shuning uchun ro'yxatda ko'rinmagan (nofaol / boshqa filial) agentlar saqlanib qoladi,
 * slot raqamlari surilmaydi (`work_slot_id` o'z agentida qoladi).
 */
export function buildTeamSlotPatches(original: TeamSlotLike[], draft: TeamSlotLike[]): TeamSlotPatch[] {
  const origBySlot = new Map<number, TeamSlotLike>();
  for (const o of original) if (o.slotNo != null) origBySlot.set(o.slotNo, o);

  const patches: TeamSlotPatch[] = [];
  const seen = new Set<number>();
  for (const d of draft) {
    if (d.slotNo == null) continue;
    seen.add(d.slotNo);
    const o = origBySlot.get(d.slotNo);
    if (!o) continue;
    if (!hasData(d)) {
      if (hasData(o)) patches.push(clearPatch(d.slotNo));
      continue;
    }
    const p: TeamSlotPatch = { slot: d.slotNo };
    if (toId(d.agentId) !== toId(o.agentId)) p.agent_id = toId(d.agentId);
    if (toId(d.expeditorUserId) !== toId(o.expeditorUserId)) p.expeditor_user_id = toId(d.expeditorUserId);
    if (!sameDays(d.weekdays, o.weekdays)) p.visit_weekdays = days(d.weekdays);
    if (Object.keys(p).length > 1) patches.push(p);
  }
  for (const [slotNo, o] of origBySlot) {
    if (!seen.has(slotNo) && hasData(o)) patches.push(clearPatch(slotNo));
  }

  const used = new Set(origBySlot.keys());
  let next = 1;
  for (const d of draft) {
    if (d.slotNo != null || !hasData(d)) continue;
    while (used.has(next)) next += 1;
    used.add(next);
    patches.push({
      slot: next,
      agent_id: toId(d.agentId),
      expeditor_user_id: toId(d.expeditorUserId),
      visit_weekdays: days(d.weekdays)
    });
  }
  return patches;
}
