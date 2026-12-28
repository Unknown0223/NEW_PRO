import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("inventory-dashboard dataset route", () => {
  it("registers dataset and filter-options routes", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/reports.route.inventory-dashboard.ts"),
      "utf8"
    );
    expect(src).toContain("/api/:slug/reports/inventory-dashboard/dataset");
    expect(src).toContain("/api/:slug/reports/inventory-dashboard/filter-options");
  });

  it("is registered from specialized reports router", () => {
    const src = readFileSync(join(here, "../src/modules/reports/reports.route.specialized.ts"), "utf8");
    expect(src).toMatch(/registerInventoryDashboardReportRoutes/);
  });
});
