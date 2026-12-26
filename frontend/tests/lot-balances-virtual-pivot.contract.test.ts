import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("lot-balances Virtual Pivot contract", () => {
  it("page uses VP workspace", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/lot-balances/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/LotBalancesVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/lotReport/i);
  });

  it("dataset id lot_balances", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/LOT_BALANCES_PIVOT_DATASET_ID\s*=\s*["']lot_balances["']/);
  });
});
