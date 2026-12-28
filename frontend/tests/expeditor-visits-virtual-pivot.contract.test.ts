import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("expeditor-visits Virtual Pivot contract", () => {
  it("page uses VP not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/expeditor-visits/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/ExpeditorVisitsVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/pivot\/expeditor|wave 7/i);
  });

  it("dataset id expeditor_visits", () => {
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/EXPEDITOR_VISITS_PIVOT_DATASET_ID\s*=\s*["']expeditor_visits["']/);
  });
});