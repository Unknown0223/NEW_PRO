import { describe, expect, it } from "vitest";
import {
  requireTradeDirectionId,
  resolveOrderTradeDirectionId
} from "../src/modules/payments/trade-direction-snapshot.pure";

describe("requireTradeDirectionId", () => {
  it("accepts explicit null (Без направления)", () => {
    expect(requireTradeDirectionId(null)).toBeNull();
  });

  it("accepts positive id", () => {
    expect(requireTradeDirectionId(12)).toBe(12);
  });

  it("throws TradeDirectionRequired when missing", () => {
    expect(() => requireTradeDirectionId(undefined)).toThrow("TradeDirectionRequired");
  });

  it("throws TradeDirectionRequired for invalid id", () => {
    expect(() => requireTradeDirectionId(0)).toThrow("TradeDirectionRequired");
    expect(() => requireTradeDirectionId(-1)).toThrow("TradeDirectionRequired");
    expect(() => requireTradeDirectionId(Number.NaN)).toThrow("TradeDirectionRequired");
  });
});

describe("resolveOrderTradeDirectionId", () => {
  it("prefers explicit body override", () => {
    expect(
      resolveOrderTradeDirectionId({
        explicit: 9,
        slotDirectionId: 3,
        agentDirectionId: 2
      })
    ).toBe(9);
  });

  it("prefers slot over agent", () => {
    expect(
      resolveOrderTradeDirectionId({
        explicit: undefined,
        slotDirectionId: 3,
        agentDirectionId: 2
      })
    ).toBe(3);
  });

  it("falls back to agent then null", () => {
    expect(
      resolveOrderTradeDirectionId({
        explicit: undefined,
        slotDirectionId: null,
        agentDirectionId: 2
      })
    ).toBe(2);
    expect(
      resolveOrderTradeDirectionId({
        explicit: undefined,
        slotDirectionId: null,
        agentDirectionId: null
      })
    ).toBeNull();
  });
});
