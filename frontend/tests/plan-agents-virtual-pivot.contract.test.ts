import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("plan-agents Virtual Pivot contract", () => {
  it("page uses VP not FlatReportPage", () => {
    const page = readFileSync(join(frontendRoot, "app/(dashboard)/reports/plan-agents/page.tsx"), "utf8");
    expect(page).toMatch(/PlanAgentsPivotVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/wave 13/i);
  });

  it("dataset id plan_agents", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/PLAN_AGENTS_PIVOT_DATASET_ID\s*=\s*["']plan_agents["']/);
  });
});