import { describe, expect, it } from "vitest";
import { INVENTORY_PIVOT_FIELDS } from "../src/modules/reports/inventory-report.dataset";

describe("inventory pivot fields", () => {
  it("includes client grain columns", () => {
    const ids = INVENTORY_PIVOT_FIELDS.map((f) => f.id);
    expect(ids).toContain("client_id");
    expect(ids).toContain("amount");
  });
});