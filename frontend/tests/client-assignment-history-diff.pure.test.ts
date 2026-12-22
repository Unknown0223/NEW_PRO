import { describe, expect, it } from "vitest";
import { describeAssignmentChange } from "@/lib/client-assignment-history-diff.pure";

const s = (
  slot: number,
  agent_id: number | null,
  expeditor_user_id: number | null = null,
  visit_weekdays: number[] = []
) => ({
  slot,
  agent_id,
  expeditor_user_id,
  visit_weekdays,
  work_slot_id: null
});
const names = { "133": "Mirzaraimov", "9": "Abdullayev", "74": "Ekspeditor A" };

describe("describeAssignmentChange", () => {
  it("faqat o'zgargan maydonlar, nom bilan", () => {
    expect(describeAssignmentChange([s(1, 133, 74, [1, 3])], [s(1, 9, 74, [1, 3])], names)).toEqual(
      [{ slot: 1, field: "Агент", from: "Mirzaraimov", to: "Abdullayev" }]
    );
  });

  it("kunlar va yangi / o'chirilgan slot", () => {
    expect(describeAssignmentChange([s(1, 9, null, [1, 3])], [s(1, 9, null, [])], names)).toEqual([
      { slot: 1, field: "Дни визита", from: "Пн, Ср", to: "—" }
    ]);
    expect(describeAssignmentChange([s(1, 9)], [s(1, 9), s(2, 133)], names)).toEqual([
      { slot: 2, field: "Агент", from: "—", to: "Mirzaraimov" }
    ]);
  });

  it("before yo'q — hammasi 'неизвестно' dan", () => {
    expect(describeAssignmentChange(null, [s(1, 9)], names)).toEqual([
      { slot: 1, field: "Агент", from: "неизвестно", to: "Abdullayev" }
    ]);
  });

  it("nomi topilmasa — #id", () => {
    expect(describeAssignmentChange([s(1, 5)], [s(1, 6)], {})).toEqual([
      { slot: 1, field: "Агент", from: "#5", to: "#6" }
    ]);
  });
});
