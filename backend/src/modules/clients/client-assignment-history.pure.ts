import { type AgentAssignmentPatch, parseVisitWeekdaysJson } from "./clients.types";

export type AssignmentSnapshotSlot = {
  slot: number;
  agent_id: number | null;
  expeditor_user_id: number | null;
  visit_weekdays: number[];
  work_slot_id: number | null;
};

export type AssignmentHistorySource = "card" | "group_processing" | "import" | "restore" | "other";

export type HistoryEntryForRestore = {
  id: number;
  before: AssignmentSnapshotSlot[] | null;
  after: AssignmentSnapshotSlot[];
  approximate: boolean;
};

export type ClientRestorePlan = {
  status: "ok" | "changed_since" | "approximate" | "noop";
  patches: AgentAssignmentPatch[];
};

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

function agentIds(snap: readonly AssignmentSnapshotSlot[] | null): Set<number> {
  return new Set((snap ?? []).map((s) => s.agent_id).filter((id): id is number => id != null));
}

export function agentDelta(
  before: readonly AssignmentSnapshotSlot[] | null,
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
 * Bir mijozning tanlangan yozuvlari (id bo'yicha) → eng birinchi `before` holatiga qaytarish.
 * Joriy holat eng oxirgi `after` ga teng bo'lmasa — keyin boshqa o'zgarish bo'lgan, tegilmaydi.
 */
export function planClientRestore(
  entries: readonly HistoryEntryForRestore[],
  current: readonly AssignmentSnapshotSlot[]
): ClientRestorePlan {
  const sorted = [...entries].sort((x, y) => x.id - y.id);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last || sorted.some((e) => e.approximate) || first.before == null) {
    return { status: "approximate", patches: [] };
  }
  if (!assignmentSnapshotsEqual(current, last.after)) {
    return { status: "changed_since", patches: [] };
  }
  const target = bySlot(first.before);
  const now = bySlot(current);
  const slots = [...new Set([...target.keys(), ...now.keys()])].sort((x, y) => x - y);
  const patches: AgentAssignmentPatch[] = [];
  for (const slot of slots) {
    const t = target.get(slot);
    if (slotEqual(t, now.get(slot))) continue;
    patches.push({
      slot,
      agent_id: t?.agent_id ?? null,
      expeditor_user_id: t?.expeditor_user_id ?? null,
      visit_weekdays: t?.visit_weekdays ?? []
    });
  }
  return patches.length ? { status: "ok", patches } : { status: "noop", patches: [] };
}
