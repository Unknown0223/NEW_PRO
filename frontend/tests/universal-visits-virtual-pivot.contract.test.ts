import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("universal-visits Virtual Pivot contract", () => {
  it("page uses VP not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/universal-visits/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/UniversalVisitsVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/planVisit|wave 6/i);
  });

  it("visits redirects to universal-visits VP", () => {
    const page = readFileSync(join(frontendRoot, "app/(dashboard)/reports/visits/page.tsx"), "utf8");
    expect(page).toMatch(/redirect\(/);
    expect(page).toMatch(/\/reports\/universal-visits/);
    expect(page).not.toMatch(/FlatReportPage/);
  });

  it("dataset id universal_visits", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/VISITS_PIVOT_DATASET_ID\s*=\s*["']universal_visits["']/);
  });
});