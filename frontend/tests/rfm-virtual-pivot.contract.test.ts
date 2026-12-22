import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("rfm Virtual Pivot contract", () => {
  it("page uses RfmVirtualPivotWorkspace not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/rfm/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/RfmVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/pivot\/rfm|wave 5/i);
  });

  it("flat builder lists design columns", async () => {
    const { buildRfmFlatPivotConfig, RFM_DEFAULT_FLAT_FIELD_IDS } = await import(
      "../components/reports/rfm/rfm-pivot-fields"
    );
    const cfg = buildRfmFlatPivotConfig();
    expect(cfg.options.layoutForm).toBe("flat");
    expect(cfg.rows).toEqual([...RFM_DEFAULT_FLAT_FIELD_IDS]);
  });

  it("filter config matches rfm flat filters", () => {
    const src = readFileSync(
      join(frontendRoot, "components/reports/rfm/rfm-filter-config.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/paramKey:\s*["']group_by["']/);
    expect(src).toMatch(/apiPath:\s*["']rfm["']/);
    expect(src).toMatch(/exportPermission:\s*["']reports\.rfm\.export["']/);
  });

  it("workspace uses dataset + saved dataset id", () => {
    const hook = readFileSync(
      join(frontendRoot, "components/reports/rfm/use-rfm-pivot.ts"),
      "utf8"
    );
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(hook).toMatch(/\/reports\/rfm\/dataset/);
    expect(bridge).toMatch(/RFM_PIVOT_DATASET_ID\s*=\s*["']rfm["']/);
  });
});