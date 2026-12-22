import { describe, expect, it } from "vitest";
import {
  agentDelta,
  assignmentSnapshotsEqual,
  planClientRestore,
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
    expect(agentDelta(null, [s(1, 9)])).toEqual({ removed: [], added: [9] });
  });

  it("tiklash: bir nechta yozuv — eng birinchi before ga, faqat o'zgargan slotlar", () => {
    const entries = [
      {
        id: 1,
        before: [s(1, 133, 74, [1]), s(2, 5)],
        after: [s(1, 133, null), s(2, 5)],
        approximate: false
      },
      {
        id: 2,
        before: [s(1, 133, null), s(2, 5)],
        after: [s(1, 9, 74), s(2, 5)],
        approximate: false
      }
    ];
    const plan = planClientRestore(entries, [s(1, 9, 74), s(2, 5)]);
    expect(plan.status).toBe("ok");
    expect(plan.patches).toEqual([
      { slot: 1, agent_id: 133, expeditor_user_id: 74, visit_weekdays: [1] }
    ]);
  });

  it("tiklash: yangi qo'shilgan slot o'chiriladi", () => {
    const plan = planClientRestore(
      [{ id: 1, before: [s(1, 4)], after: [s(1, 4), s(2, 8)], approximate: false }],
      [s(1, 4), s(2, 8)]
    );
    expect(plan.patches).toEqual([
      { slot: 2, agent_id: null, expeditor_user_id: null, visit_weekdays: [] }
    ]);
  });

  it("tiklash: keyin yana o'zgargan bo'lsa tegilmaydi", () => {
    const plan = planClientRestore(
      [{ id: 1, before: [s(1, 133)], after: [s(1, 9)], approximate: false }],
      [s(1, 42)]
    );
    expect(plan).toEqual({ status: "changed_since", patches: [] });
  });

  it("tiklash: taxminiy yozuv yoki before yo'q — tiklanmaydi", () => {
    expect(
      planClientRestore(
        [{ id: 1, before: [s(1, 1)], after: [s(1, 9)], approximate: true }],
        [s(1, 9)]
      ).status
    ).toBe("approximate");
    expect(
      planClientRestore([{ id: 1, before: null, after: [s(1, 9)], approximate: false }], [s(1, 9)])
        .status
    ).toBe("approximate");
  });

  it("tiklash: before == joriy holat — noop", () => {
    const plan = planClientRestore(
      [{ id: 1, before: [s(1, 9)], after: [s(1, 9)], approximate: false }],
      [s(1, 9)]
    );
    expect(plan).toEqual({ status: "noop", patches: [] });
  });
});
