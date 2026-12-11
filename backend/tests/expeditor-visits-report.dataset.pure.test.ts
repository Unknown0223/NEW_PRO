import { describe, expect, it } from "vitest";
import { EXPEDITOR_VISITS_PIVOT_FIELDS } from "../src/modules/reports/expeditor-visits-report.dataset";

describe("expeditor-visits pivot fields", () => {
  it("lists expeditor visit column ids", () => {
    expect(EXPEDITOR_VISITS_PIVOT_FIELDS.map((f) => f.id)).toContain("expeditor_name");
    expect(EXPEDITOR_VISITS_PIVOT_FIELDS.map((f) => f.id)).toContain("payment_sum");
  });
});