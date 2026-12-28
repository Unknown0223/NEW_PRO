import { describe, expect, it } from "vitest";
import { UNIVERSAL_VISITS_PIVOT_FIELDS } from "../src/modules/reports/universal-visits-report.dataset";

describe("universal-visits pivot fields", () => {
  it("lists agent KPI column ids", () => {
    expect(UNIVERSAL_VISITS_PIVOT_FIELDS.map((f) => f.id)).toContain("agent_name");
    expect(UNIVERSAL_VISITS_PIVOT_FIELDS.map((f) => f.id)).toContain("visit_pct");
  });
});