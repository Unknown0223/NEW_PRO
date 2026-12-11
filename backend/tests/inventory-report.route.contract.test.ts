import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("inventory GET dataset route contract", () => {
  it("registers /api/:slug/reports/inventory/dataset", () => {
    const src = readFileSync(join(here, "../src/modules/reports/reports.route.inventory.ts"), "utf8");
    expect(src).toContain("/api/:slug/reports/inventory/dataset");
  });
});