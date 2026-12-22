import { describe, expect, it } from "vitest";
import { hideShelfReturnsInAgentReport } from "../src/modules/reports/agent-orders.helpers";

describe("hideShelfReturnsInAgentReport", () => {
  it("hides shelf returns when the order type is not chosen", () => {
    expect(hideShelfReturnsInAgentReport({})).toBe(true);
  });

  it("keeps them when the user asks for a shelf return", () => {
    expect(hideShelfReturnsInAgentReport({ order_type: "return" })).toBe(false);
    expect(hideShelfReturnsInAgentReport({ order_types: ["order", "return"] })).toBe(false);
  });

  it("still hides them when only a sale is chosen", () => {
    expect(hideShelfReturnsInAgentReport({ order_type: "order" })).toBe(true);
  });
});
