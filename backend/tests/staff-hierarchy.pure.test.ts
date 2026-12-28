import { describe, expect, it } from "vitest";
import {
  buildManagerChain,
  directManagerId,
  validateManagerAssignment,
  type HierarchyUser
} from "../src/modules/staff-transfer/staff-hierarchy.pure";

const u = (
  id: number,
  role: string,
  extra: Partial<HierarchyUser> = {}
): HierarchyUser => ({
  id,
  role,
  manager_user_id: null,
  supervisor_user_id: null,
  is_active: true,
  ...extra
});

describe("staff hierarchy", () => {
  it("agentda manager yo'q bo'lsa supervisor ishlatiladi", () => {
    expect(directManagerId(u(1, "agent", { supervisor_user_id: 5 }))).toBe(5);
    expect(directManagerId(u(1, "agent", { manager_user_id: 7, supervisor_user_id: 5 }))).toBe(7);
    expect(directManagerId(u(2, "expeditor", { supervisor_user_id: 5 }))).toBeNull();
  });

  it("zanjir pastdan yuqoriga, bevosita rahbar birinchi", () => {
    const users = [
      u(1, "agent", { supervisor_user_id: 2 }),
      u(2, "supervisor", { manager_user_id: 3 }),
      u(3, "regional_manager", { manager_user_id: 4 }),
      u(4, "director")
    ];
    expect(buildManagerChain(1, users)).toEqual([2, 3, 4]);
  });

  it("rahbarsiz xodim — bo'sh zanjir", () => {
    expect(buildManagerChain(1, [u(1, "cashier")])).toEqual([]);
  });

  it("nofaol rahbar zanjirdan chiqariladi, lekin undan yuqorisi qoladi", () => {
    const users = [
      u(1, "expeditor", { manager_user_id: 2 }),
      u(2, "logist", { manager_user_id: 3, is_active: false }),
      u(3, "director")
    ];
    expect(buildManagerChain(1, users)).toEqual([3]);
  });

  it("aylana bo'lsa zanjir cheksiz aylanmaydi", () => {
    const users = [
      u(1, "manager", { manager_user_id: 2 }),
      u(2, "director", { manager_user_id: 1 })
    ];
    expect(buildManagerChain(1, users)).toEqual([2]);
  });

  it("rahbar tayinlash: o'zi, aylana, boshqa tenant yoki nofaol rad etiladi", () => {
    const users = [
      u(1, "agent", { supervisor_user_id: 2 }),
      u(2, "supervisor", { manager_user_id: 3 }),
      u(3, "director"),
      u(9, "manager", { is_active: false })
    ];
    expect(validateManagerAssignment(3, 3, users)).toBe("SELF");
    expect(validateManagerAssignment(3, 1, users)).toBe("CYCLE");
    expect(validateManagerAssignment(1, 42, users)).toBe("NOT_FOUND");
    expect(validateManagerAssignment(1, 9, users)).toBe("INACTIVE");
    expect(validateManagerAssignment(1, 3, users)).toBeNull();
    expect(validateManagerAssignment(1, null, users)).toBeNull();
  });
});
