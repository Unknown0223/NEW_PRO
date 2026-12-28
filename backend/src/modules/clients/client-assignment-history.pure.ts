import { type AgentAssignmentPatch, parseVisitWeekdaysJson } from "./clients.types";

export type AssignmentSnapshotSlot = {
  slot: number;
  agent_id: number | null;
  expeditor_user_id: number | null;
  visit_weekdays: number[];
  work_slot_id: number | null;
};

export type AssignmentHistorySource = "card" | "group_processing" | "import" | "restore" | "other";

type RawAssignmentRow = {
  slot: number;
  agent_id: number | null;
  expeditor_user_id: number | null;
  visit_weekdays: unknown;
  work_slot_id?: number | null;
};

export function snapshotAssignments(rows: readonly RawAssignmentRow[]): AssignmentSnapshotSlot[] {
  return rows
    .map((r) => ({
      slot: r.slot,
      agent_id: r.agent_id ?? null,
      expeditor_user_id: r.expeditor_user_id ?? null,
      visit_weekdays: [...parseVisitWeekdaysJson(r.visit_weekdays)].sort((a, b) => a - b),
      work_slot_id: r.work_slot_id ?? null
    }))
    .sort((a, b) => a.slot - b.slot);
}

function slotEqual(
  a: AssignmentSnapshotSlot | undefined,
  b: AssignmentSnapshotSlot | undefined
): boolean {
  if (!a || !b) return a === b;
  return (
    a.agent_id === b.agent_id &&
    a.expeditor_user_id === b.expeditor_user_id &&
    a.visit_weekdays.join(",") === b.visit_weekdays.join(",")
  );
}

function bySlot(snap: readonly AssignmentSnapshotSlot[]): Map<number, AssignmentSnapshotSlot> {
  return new Map(snap.map((s) => [s.slot, s]));
}

/** `work_slot_id` ichki bog'lanish — foydalanuvchi o'zgartirmaydi, solishtirilmaydi. */
export function assignmentSnapshotsEqual(
  a: readonly AssignmentSnapshotSlot[],
  b: readonly AssignmentSnapshotSlot[]
): boolean {
  const ma = bySlot(a);
  const mb = bySlot(b);
  if (ma.size !== mb.size) return false;
  for (const [slot, sa] of ma) {
    if (!slotEqual(sa, mb.get(slot))) return false;
  }
  return true;
}

function agentIds(snap: readonly AssignmentSnapshotSlot[]): Set<number> {
  return new Set(snap.map((s) => s.agent_id).filter((id): id is number => id != null));
}

export function agentDelta(
  before: readonly AssignmentSnapshotSlot[],
  after: readonly AssignmentSnapshotSlot[]
): { removed: number[]; added: number[] } {
  const b = agentIds(before);
  const a = agentIds(after);
  return {
    removed: [...b].filter((id) => !a.has(id)).sort((x, y) => x - y),
    added: [...a].filter((id) => !b.has(id)).sort((x, y) => x - y)
  };
}

/**
 * Joriy holatdan `target` holatiga o'tish uchun faqat farq qiladigan slotlar (merge rejimi).
 * Target'da yo'q slot — agent/ekspeditor null bilan o'chiriladi.
 */
export function assignmentPatchesTo(
  current: readonly AssignmentSnapshotSlot[],
  target: readonly AssignmentSnapshotSlot[]
): AgentAssignmentPatch[] {
  const now = bySlot(current);
  const want = bySlot(target);
  const slots = [...new Set([...now.keys(), ...want.keys()])].sort((x, y) => x - y);
  const out: AgentAssignmentPatch[] = [];
  for (const slot of slots) {
    const t = want.get(slot);
    if (slotEqual(t, now.get(slot))) continue;
    out.push({
      slot,
      agent_id: t?.agent_id ?? null,
      expeditor_user_id: t?.expeditor_user_id ?? null,
      visit_weekdays: t?.visit_weekdays ?? []
    });
  }
  return out;
}
