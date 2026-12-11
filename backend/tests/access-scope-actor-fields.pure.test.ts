import { describe, expect, it } from "vitest";
import { EMPTY_ACCESS_SCOPE } from "../src/modules/access/access-staff-scope";

describe("AccessAgentScope actor fields", () => {
  it("EMPTY_ACCESS_SCOPE staff_dimension_bound false va branch/territory bo‘sh", () => {
    expect(EMPTY_ACCESS_SCOPE.staff_dimension_bound).toBe(false);
    expect(EMPTY_ACCESS_SCOPE.branch_codes).toEqual([]);
    expect(EMPTY_ACCESS_SCOPE.territory_terms).toEqual([]);
    expect(EMPTY_ACCESS_SCOPE.payment_methods).toEqual([]);
  });
});