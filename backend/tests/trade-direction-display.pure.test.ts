import { describe, expect, it } from "vitest";
import {
  expandTradeDirectionMatchTokens,
  tradeDirectionDisplayFromRef
} from "../src/modules/sales-directions/trade-direction-display.pure";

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

describe("sales channel labels", () => {
  it("prefers human-readable name over stored code", () => {
    expect(tradeDirectionDisplayFromRef({ code: "TRADTRADE", name: "TRAD TRADE" }, "TRADTRADE")).toBe(
      "TRAD TRADE"
    );
  });
});

describe("expandTradeDirectionMatchTokens", () => {
  it("adds catalog name and code for either stored token", () => {
    expect(
      expandTradeDirectionMatchTokens(["POMPI"], [{ name: "POMPI", code: "001" }]).sort()
    ).toEqual(["001", "POMPI"]);
    expect(
      expandTradeDirectionMatchTokens(["001"], [{ name: "POMPI", code: "001" }]).sort()
    ).toEqual(["001", "POMPI"]);
  });
});
