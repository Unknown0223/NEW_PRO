import { describe, expect, it } from "vitest";
import { mergeAgentClientIds } from "../src/modules/linkage/linkage.agent-clients";

describe("mergeAgentClientIds", () => {
  it("keeps clients reached only via order history after slot reassignment", () => {
    const ids = mergeAgentClientIds({
      primaryClientIds: [],
      assignmentClientIds: [],
      orderHistoryClientIds: [55]
    });
    expect([...ids]).toEqual([55]);
  });

  it("unions primary, assignment and history without duplicates", () => {
    const ids = mergeAgentClientIds({
      primaryClientIds: [1],
      assignmentClientIds: [1, 2],
      orderHistoryClientIds: [2, 3]
    });
    expect([...ids].sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });
});
