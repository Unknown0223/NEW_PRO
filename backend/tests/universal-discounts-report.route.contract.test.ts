import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { registerUniversalDiscountsReportRoutes } from "../src/modules/reports/reports.route.universal-discounts";

describe("universal-discounts GET dataset route contract", () => {
  it("exports route registrar", () => {
    expect(typeof registerUniversalDiscountsReportRoutes).toBe("function");
  });

  it("registers /api/:slug/reports/universal-discounts/dataset", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(
      join(here, "../src/modules/reports/reports.route.universal-discounts.ts"),
      "utf8"
    );
    expect(src).toContain("/api/:slug/reports/universal-discounts/dataset");
    expect(src).toContain("getUniversalDiscountsReportDataset");
    expect(src).toContain("reportViewPreHandler");
    expect(src).toContain("universalDiscountsReportQuerySchema");
  });
});