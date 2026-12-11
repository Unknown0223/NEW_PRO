import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("user-access pivot dataset route", () => {
  it("registers dataset route", () => {
    const src = readFileSync(join(here, "../src/modules/reports/reports.route.user-access.ts"), "utf8");
    expect(src).toContain("/api/:slug/reports/user-access/dataset");
    expect(src).toContain("getUserAccessPivotDataset");
  });
});