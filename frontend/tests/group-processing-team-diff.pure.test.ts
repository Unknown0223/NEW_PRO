import { describe, expect, it } from "vitest";
import { buildTeamSlotPatches, type TeamSlotLike } from "@/lib/group-processing-team-diff.pure";

const s = (o: Partial<TeamSlotLike>): TeamSlotLike => ({
  agentId: "",
  expeditorUserId: "",
  weekdays: [],
  ...o
});

describe("buildTeamSlotPatches", () => {
  it("o'zgarishsiz klient — bo'sh", () => {
    const orig = [s({ slotNo: 1, agentId: "133", expeditorUserId: "74", weekdays: [1, 3] })];
    expect(buildTeamSlotPatches(orig, orig.map((x) => ({ ...x, weekdays: [3, 1] })))).toEqual([]);
  });

  it("faqat agent almashsa — faqat agent_id yuboriladi, slot raqami saqlanadi", () => {
    const orig = [s({ slotNo: 2, agentId: "133", expeditorUserId: "74" })];
    const draft = [s({ slotNo: 2, agentId: "9", expeditorUserId: "74" })];
    expect(buildTeamSlotPatches(orig, draft)).toEqual([{ slot: 2, agent_id: 9 }]);
  });

  it("nofaol / boshqa filial agenti tegilmaydi, faqat kunlar o'zgaradi", () => {
    const orig = [s({ slotNo: 1, agentId: "42", expeditorUserId: "68", weekdays: [1, 3] })];
    const draft = [s({ slotNo: 1, agentId: "42", expeditorUserId: "68", weekdays: [2] })];
    expect(buildTeamSlotPatches(orig, draft)).toEqual([{ slot: 1, visit_weekdays: [2] }]);
  });

  it("yo'nalish tozalansa — agent va dostavshik null", () => {
    const orig = [s({ slotNo: 3, agentId: "5", expeditorUserId: "7" })];
    const draft = [s({ slotNo: 3 })];
    expect(buildTeamSlotPatches(orig, draft)).toEqual([
      { slot: 3, agent_id: null, expeditor_user_id: null, visit_weekdays: [] }
    ]);
  });

  it("ustun olib tashlansa (draftda yo'q) — o'sha slot tozalanadi, qolganlari surilmaydi", () => {
    const orig = [s({ slotNo: 1, agentId: "5" }), s({ slotNo: 2, agentId: "6" })];
    const draft = [s({ slotNo: 2, agentId: "6" })];
    expect(buildTeamSlotPatches(orig, draft)).toEqual([
      { slot: 1, agent_id: null, expeditor_user_id: null, visit_weekdays: [] }
    ]);
  });

  it("yangi yo'nalish — bo'sh birinchi slot raqami beriladi", () => {
    const orig = [s({ slotNo: 1, agentId: "5" }), s({ slotNo: 3, agentId: "6" })];
    const draft = [...orig, s({ agentId: "8", weekdays: [5] }), s({ expeditorUserId: "9" })];
    expect(buildTeamSlotPatches(orig, draft)).toEqual([
      { slot: 2, agent_id: 8, expeditor_user_id: null, visit_weekdays: [5] },
      { slot: 4, agent_id: null, expeditor_user_id: 9, visit_weekdays: [] }
    ]);
  });

  it("bo'sh yangi ustun yuborilmaydi", () => {
    const orig = [s({ slotNo: 1, agentId: "5" })];
    expect(buildTeamSlotPatches(orig, [...orig, s({})])).toEqual([]);
  });
});
