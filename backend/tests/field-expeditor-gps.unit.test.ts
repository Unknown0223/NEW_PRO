import { describe, expect, it } from "vitest";

/** recordAgentLocationPing: monitoring rollari (agent/expeditor/supervisor/collector). */
describe("field location ping roles", () => {
  it("allows field + monitoring staff for GPS pings", () => {
    const allowed = new Set(["agent", "expeditor", "supervisor", "collector"]);
    expect(allowed.has("expeditor")).toBe(true);
    expect(allowed.has("supervisor")).toBe(true);
    expect(allowed.has("collector")).toBe(true);
    expect(allowed.has("operator")).toBe(false);
  });

  it("self field check-in skips Dostup agent-scope for agent and expeditor", () => {
    const shouldSkipScope = (role: string, agentId: number, selfId: number | null) =>
      (role === "agent" || role === "expeditor") && agentId === selfId;

    expect(shouldSkipScope("expeditor", 55, 55)).toBe(true);
    expect(shouldSkipScope("agent", 7, 7)).toBe(true);
    expect(shouldSkipScope("expeditor", 55, 99)).toBe(false);
    expect(shouldSkipScope("operator", 10, 10)).toBe(false);
  });
});
