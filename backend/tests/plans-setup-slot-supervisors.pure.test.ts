import { describe, expect, it } from "vitest";
import { admitPlanningSupervisor } from "../src/modules/plans/plans.setup.slot-agents";
import type { UserRow } from "../src/modules/plans/plans.setup.shared";

function supervisor(partial: Partial<UserRow> = {}): UserRow {
  return {
    id: 95,
    name: "SVR",
    login: "svr",
    role: "supervisor",
    code: "SVR001",
    branch: "Andijon",
    supervisor_user_id: null,
    trade_direction_id: 1,
    trade_direction: null,
    ...partial
  };
}

describe("plans.setup supervisor workplace gate", () => {
  it("hides a supervisor who is not linked to a workplace", () => {
    expect(admitPlanningSupervisor(supervisor(), undefined)).toBeNull();
  });

  it("keeps a supervisor who still occupies a workplace", () => {
    const admitted = admitPlanningSupervisor(supervisor(), {
      user_id: 95,
      direction_id: 1,
      supervisor_user_id: null,
      branch_code: "Andijon"
    });
    expect(admitted?.id).toBe(95);
  });
});
