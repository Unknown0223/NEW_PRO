import { describe, expect, it } from "vitest";
import { preferAssignedExpeditorId } from "../components/orders/order-create/draft/prefer-assigned-expeditor";

describe("preferAssignedExpeditorId", () => {
  it("prefers team row matching order agent", () => {
    expect(
      preferAssignedExpeditorId(
        [100, 200],
        {
          agent_assignments: [
            { slot: 1, agent_id: 10, expeditor_user_id: 100 },
            { slot: 2, agent_id: 5, expeditor_user_id: 200 }
          ]
        },
        5
      )
    ).toBe(200);
  });

  it("falls back to first slot when agent mismatch", () => {
    expect(
      preferAssignedExpeditorId(
        [100, 200],
        {
          agent_assignments: [
            { slot: 2, agent_id: 10, expeditor_user_id: 100 },
            { slot: 1, agent_id: 11, expeditor_user_id: 200 }
          ]
        },
        5
      )
    ).toBe(200);
  });

  it("autosets sole expeditor when team empty", () => {
    expect(preferAssignedExpeditorId([7], { agent_assignments: [] }, null)).toBe(7);
  });
});
