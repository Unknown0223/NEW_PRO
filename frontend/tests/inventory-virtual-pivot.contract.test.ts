import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("inventory Virtual Pivot contract", () => {
  it("page uses VP not FlatReportPage", () => {
    const page = readFileSync(join(frontendRoot, "app/(dashboard)/reports/inventory/page.tsx"), "utf8");
    expect(page).toMatch(/InventoryVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/wave 8/i);
  });

  it("dataset id inventory", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/INVENTORY_PIVOT_DATASET_ID\s*=\s*["']inventory["']/);
  });
});