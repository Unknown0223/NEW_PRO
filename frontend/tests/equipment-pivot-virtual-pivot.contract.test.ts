import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("equipment-pivot Virtual Pivot contract", () => {
  it("page uses VP not FlatReportPage", () => {
    const page = readFileSync(join(frontendRoot, "app/(dashboard)/reports/equipment-pivot/page.tsx"), "utf8");
    expect(page).toMatch(/EquipmentPivotVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/wave 14/i);
  });

  it("dataset id equipment", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/EQUIPMENT_PIVOT_DATASET_ID\s*=\s*["']equipment["']/);
  });
});