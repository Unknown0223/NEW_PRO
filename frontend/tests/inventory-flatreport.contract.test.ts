import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("inventory FlatReport chrome contract", () => {
  it("inventory page uses Virtual Pivot workspace (wave 8)", () => {
    const src = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/inventory/page.tsx"),
      "utf8"
    );
    expect(src).toMatch(/InventoryVirtualPivotWorkspace/);
    expect(src).not.toMatch(/FlatReportPage/);
  });
});
