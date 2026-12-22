import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

const cases = [
  ["plan-agents", "PlanAgentsPivotVirtualPivotWorkspace", "PLAN_AGENTS_PIVOT_DATASET_ID", "plan_agents", "wave 13"],
  ["equipment-pivot", "EquipmentPivotVirtualPivotWorkspace", "EQUIPMENT_PIVOT_DATASET_ID", "equipment", "wave 14"],
  ["user-access", "UserAccessPivotVirtualPivotWorkspace", "USER_ACCESS_PIVOT_DATASET_ID", "user_access", "wave 15"]
] as const;

describe("pivot waves 13–15", () => {
  it.each(cases)("%s page contract", (slug, workspace, constName, datasetId, waveTag) => {
    const page = readFileSync(join(frontendRoot, `app/(dashboard)/reports/${slug}/page.tsx`), "utf8");
    expect(page).toMatch(new RegExp(workspace));
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(new RegExp(waveTag, "i"));
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(new RegExp(`${constName}\\s*=\\s*["']${datasetId}["']`));
  });
});