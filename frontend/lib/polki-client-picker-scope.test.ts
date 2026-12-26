import { describe, expect, it } from "vitest";
import { shouldApplyEligibleClientIdsScope } from "./polki-client-picker-scope";

describe("shouldApplyEligibleClientIdsScope", () => {
  it("skips truncated create-context ids when user types a name", () => {
    expect(shouldApplyEligibleClientIdsScope([1, 2, 3], "Барака")).toBe(false);
    expect(shouldApplyEligibleClientIdsScope([1, 2, 3], "  mini  ")).toBe(false);
  });

  it("keeps scope only for empty browse", () => {
    expect(shouldApplyEligibleClientIdsScope([1, 2, 3], "")).toBe(true);
    expect(shouldApplyEligibleClientIdsScope([1, 2, 3], "   ")).toBe(true);
  });

  it("never scopes when ids missing or empty", () => {
    expect(shouldApplyEligibleClientIdsScope(undefined, "")).toBe(false);
    expect(shouldApplyEligibleClientIdsScope(null, "x")).toBe(false);
    expect(shouldApplyEligibleClientIdsScope([], "")).toBe(false);
  });
});
