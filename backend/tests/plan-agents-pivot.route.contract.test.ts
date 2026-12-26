import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("plan-agents pivot dataset route", () => {
  it("registers dataset route", () => {
    const src = readFileSync(join(here, "../src/modules/reports/reports.route.plan-agents.ts"), "utf8");
    expect(src).toContain("/api/:slug/reports/plan-agents/dataset");
    expect(src).toContain("getPlanAgentsPivotDataset");
  });
});