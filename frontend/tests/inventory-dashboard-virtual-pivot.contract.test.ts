import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("inventory-dashboard Virtual Pivot contract", () => {
  it("page uses VP workspace", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/inventory-dashboard/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/InventoryDashboardVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/pivotInventory\/dashboard/i);
  });

  it("dataset id inventory_dashboard", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/INVENTORY_DASHBOARD_PIVOT_DATASET_ID\s*=\s*["']inventory_dashboard["']/);
  });
});
