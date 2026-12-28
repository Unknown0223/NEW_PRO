import { describe, expect, it } from "vitest";
import { preferAssignedAgentId } from "../components/orders/order-create/draft/prefer-assigned-agent";

describe("preferAssignedAgentId", () => {
  it("prefers client.agent_id when new employee replaced old (both still in picker)", () => {
    expect(
      preferAssignedAgentId([11, 22], {
        agent_id: 22,
        agent_assignments: [{ agent_id: 22 }]
      })
    ).toBe(22);
  });

  it("falls back to first assignment still in picker", () => {
    expect(
      preferAssignedAgentId([11, 22], {
        agent_id: null,
        agent_assignments: [{ agent_id: 99 }, { agent_id: 11 }]
      })
    ).toBe(11);
  });

  it("autosets sole agent when client has no assignment match", () => {
    expect(preferAssignedAgentId([7], { agent_id: null, agent_assignments: [] })).toBe(7);
  });

  it("does not guess when multiple history agents and no current assignment", () => {
    expect(
      preferAssignedAgentId([11, 22], { agent_id: null, agent_assignments: [] })
    ).toBeNull();
  });
});
