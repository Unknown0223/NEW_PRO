import { describe, expect, it } from "vitest";
import {
  agentDelta,
  assignmentPatchesTo,
  assignmentSnapshotsEqual,
  snapshotAssignments,
  type AssignmentSnapshotSlot
} from "../src/modules/clients/client-assignment-history.pure";

const s = (
  slot: number,
  agent_id: number | null,
  expeditor_user_id: number | null = null,
  visit_weekdays: number[] = []
): AssignmentSnapshotSlot => ({
  slot,
  agent_id,
  expeditor_user_id,
  visit_weekdays,
  work_slot_id: null
});

describe("client assignment history (pure)", () => {
  it("snapshot: slot va kunlar tartiblanadi", () => {
    const snap = snapshotAssignments([
      { slot: 2, agent_id: 5, expeditor_user_id: null, visit_weekdays: [3, 1], work_slot_id: 7 },
      { slot: 1, agent_id: 4, expeditor_user_id: 9, visit_weekdays: "[2]", work_slot_id: null }
    ]);
    expect(snap).toEqual([
      { slot: 1, agent_id: 4, expeditor_user_id: 9, visit_weekdays: [2], work_slot_id: null },
      { slot: 2, agent_id: 5, expeditor_user_id: null, visit_weekdays: [1, 3], work_slot_id: 7 }
    ]);
  });

  it("tenglik: work_slot_id hisobga olinmaydi", () => {
    expect(assignmentSnapshotsEqual([{ ...s(1, 4), work_slot_id: 7 }], [s(1, 4)])).toBe(true);
    expect(assignmentSnapshotsEqual([s(1, 4, null, [1])], [s(1, 4, null, [2])])).toBe(false);
    expect(assignmentSnapshotsEqual([s(1, 4)], [s(1, 4), s(2, 5)])).toBe(false);
  });

  it("agentDelta: olib tashlangan va qo'shilgan agentlar", () => {
    expect(agentDelta([s(1, 133), s(2, 5)], [s(1, 9), s(2, 5)])).toEqual({
      removed: [133],
      added: [9]
    });
    expect(agentDelta([], [s(1, 9)])).toEqual({ removed: [], added: [9] });
  });

  it("assignmentPatchesTo: faqat farq qilgan slotlar", () => {
    const patches = assignmentPatchesTo([s(1, 9, 74), s(2, 5)], [s(1, 133, 74, [1]), s(2, 5)]);
    expect(patches).toEqual([
      { slot: 1, agent_id: 133, expeditor_user_id: 74, visit_weekdays: [1] }
    ]);
  });

  it("assignmentPatchesTo: maqsadda yo'q slot bo'shatiladi", () => {
    expect(assignmentPatchesTo([s(1, 4), s(2, 8)], [s(1, 4)])).toEqual([
      { slot: 2, agent_id: null, expeditor_user_id: null, visit_weekdays: [] }
    ]);
  });

  it("assignmentPatchesTo: bir xil holat — bo'sh", () => {
    expect(assignmentPatchesTo([s(1, 4)], [s(1, 4)])).toEqual([]);
  });
});
