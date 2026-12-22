import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("universal-visits GET dataset route contract", () => {
  it("registers /api/:slug/reports/universal-visits/dataset", () => {
    const src = readFileSync(
      join(here, "../src/modules/reports/reports.route.universal-visits.ts"),
      "utf8"
    );
    expect(src).toContain("/api/:slug/reports/universal-visits/dataset");
  });
});