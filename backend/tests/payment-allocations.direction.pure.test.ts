import { describe, expect, it } from "vitest";
import {
  allocationDirectionClause,
  resolveTradeDirectionIdForAgent
} from "../src/modules/payments/payment-allocations.direction.pure";

describe("resolveTradeDirectionIdForAgent", () => {
  it("returns null for null agent", () => {
    expect(resolveTradeDirectionIdForAgent(null)).toBeNull();
  });

  it("returns agent trade_direction_id", () => {
    expect(resolveTradeDirectionIdForAgent({ trade_direction_id: 5 })).toBe(5);
  });

  it("returns null when agent has no direction", () => {
    expect(resolveTradeDirectionIdForAgent({ trade_direction_id: null })).toBeNull();
  });
});

describe("allocationDirectionClause", () => {
  it("undefined → any (no filter / legacy)", () => {
    expect(allocationDirectionClause(undefined)).toEqual({ mode: "any" });
  });

  it("null → only snapshot null", () => {
    expect(allocationDirectionClause(null)).toEqual({ mode: "null" });
  });

  it("number → exact id", () => {
    expect(allocationDirectionClause(7)).toEqual({ mode: "id", id: 7 });
  });
});
