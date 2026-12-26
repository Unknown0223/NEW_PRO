import { describe, expect, it } from "vitest";
import {
  admitPlanningAgent,
  agentFitsPlanningDirection,
  withSlotSupervisor
} from "../src/modules/plans/plans.setup.slot-agents";
import type { UserRow } from "../src/modules/plans/plans.setup.shared";

const direction = { id: 1, name: "POMPI", code: null };

function agent(partial: Partial<UserRow>): UserRow {
  return {
    id: 150,
    name: "Agent",
    login: "agent",
    role: "agent",
    code: null,
    branch: "Andijon",
    supervisor_user_id: null,
    trade_direction_id: 1,
    trade_direction: null,
    ...partial
  };
}

describe("plans.setup.slot-agents", () => {
  it("takes supervisor from the work slot when the user has none", () => {
    const next = withSlotSupervisor(agent({}), {
      user_id: 150,
      direction_id: 1,
      supervisor_user_id: 136,
      branch_code: "Andijon"
    });
    expect(next.supervisor_user_id).toBe(136);
  });

  it("keeps the user supervisor when it is already set", () => {
    const next = withSlotSupervisor(agent({ supervisor_user_id: 121 }), {
      user_id: 150,
      direction_id: 1,
      supervisor_user_id: 136,
      branch_code: "Andijon"
    });
    expect(next.supervisor_user_id).toBe(121);
  });

  it("fills an empty user branch from the work slot", () => {
    const next = withSlotSupervisor(agent({ branch: null }), {
      user_id: 150,
      direction_id: 1,
      supervisor_user_id: null,
      branch_code: "Andijon"
    });
    expect(next.branch).toBe("Andijon");
  });

  it("matches direction from the work slot when the user direction is empty", () => {
    expect(
      agentFitsPlanningDirection(agent({ trade_direction_id: null }), direction, {
        user_id: 150,
        direction_id: 1,
        supervisor_user_id: null,
        branch_code: "Andijon"
      })
    ).toBe(true);
  });

  it("keeps an unlinked agent out of plan setup even when a supervisor is set", () => {
    expect(
      admitPlanningAgent(
        agent({
          id: 37,
          name: "Qurbonaliyev Jasurbek",
          supervisor_user_id: 95,
          trade_direction_id: 1
        }),
        undefined,
        direction,
        false
      )
    ).toBeNull();
  });

  it("keeps an unlinked KPI-group agent out of plan setup", () => {
    expect(
      admitPlanningAgent(
        agent({
          id: 37,
          supervisor_user_id: 95,
          trade_direction_id: 1
        }),
        undefined,
        direction,
        true
      )
    ).toBeNull();
  });

  it("admits a slotted agent even without a supervisor", () => {
    const admitted = admitPlanningAgent(
      agent({ supervisor_user_id: null, trade_direction_id: 1 }),
      {
        user_id: 150,
        direction_id: 1,
        supervisor_user_id: null,
        branch_code: "Andijon"
      },
      direction,
      false
    );
    expect(admitted?.id).toBe(150);
    expect(admitted?.supervisor_user_id).toBeNull();
  });
});
