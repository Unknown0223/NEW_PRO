import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { registerUniversalSalesReportRoutes } from "../src/modules/reports/reports.route.universal-sales";

describe("universal-sales GET dataset route contract", () => {
  it("exports route registrar", () => {
    expect(typeof registerUniversalSalesReportRoutes).toBe("function");
  });

  it("registers /api/:slug/reports/universal-sales/dataset", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, "../src/modules/reports/reports.route.universal-sales.ts"), "utf8");
    expect(src).toContain("/api/:slug/reports/universal-sales/dataset");
    expect(src).toContain("getUniversalSalesReportDataset");
    expect(src).toContain("reportViewPreHandler");
    expect(src).toContain("universalSalesReportQuerySchema");
  });
});