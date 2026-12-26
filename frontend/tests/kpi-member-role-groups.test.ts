import { describe, expect, it } from "vitest";
import { groupKpiMembersByRole } from "../components/settings/sales-directions/kpi-member-role-groups";

describe("groupKpiMembersByRole", () => {
  it("puts people under their role and sorts roles by label", () => {
    const groups = groupKpiMembersByRole([
      { id: 2, fio: "Бек", role: "supervisor", role_label: "Супервайзер" },
      { id: 1, fio: "Али", role: "agent", role_label: "Агент" },
      { id: 3, fio: "Вали", role: "agent", role_label: "Агент" }
    ]);
    expect(groups.map((g) => g.role)).toEqual(["agent", "supervisor"]);
    expect(groups[0]?.members.map((m) => m.id)).toEqual([1, 3]);
    expect(groups[1]?.members.map((m) => m.fio)).toEqual(["Бек"]);
  });
});
