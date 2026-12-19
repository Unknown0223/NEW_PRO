import { describe, expect, it } from "vitest";
import { tradeDirectionDisplayFromRef } from "../src/modules/sales-directions/trade-direction-display.pure";

describe("tradeDirectionDisplayFromRef", () => {
  it("prefers human-readable name over code", () => {
    expect(
      tradeDirectionDisplayFromRef({ code: "001", name: "Food" }, "001")
    ).toBe("Food");
  });

  it("falls back to code when name empty", () => {
    expect(tradeDirectionDisplayFromRef({ code: "001", name: "  " }, null)).toBe("001");
  });

  it("falls back to legacy string when no ref", () => {
    expect(tradeDirectionDisplayFromRef(null, "Legacy")).toBe("Legacy");
  });
});
