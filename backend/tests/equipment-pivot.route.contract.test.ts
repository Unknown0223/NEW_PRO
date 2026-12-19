import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("equipment-pivot dataset route", () => {
  it("registers dataset route", () => {
    const src = readFileSync(join(here, "../src/modules/reports/reports.route.equipment-pivot.ts"), "utf8");
    expect(src).toContain("/api/:slug/reports/equipment-pivot/dataset");
  });
});