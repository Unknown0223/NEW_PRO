import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { registerShelfReturnsReportRoutes } from "../src/modules/reports/reports.route.shelf-returns";

describe("shelf-returns GET dataset route contract", () => {
  it("exports route registrar", () => {
    expect(typeof registerShelfReturnsReportRoutes).toBe("function");
  });

  it("registers /api/:slug/reports/shelf-returns/dataset", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(
      join(here, "../src/modules/reports/reports.route.shelf-returns.ts"),
      "utf8"
    );
    expect(src).toContain("/api/:slug/reports/shelf-returns/dataset");
    expect(src).toContain("getShelfReturnsReportDataset");
    expect(src).toContain("reportViewPreHandler");
    expect(src).toContain("shelfReturnsQuerySchema");
  });
});