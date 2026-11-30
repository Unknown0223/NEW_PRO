import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("shelf-returns Virtual Pivot contract", () => {
  it("page uses ShelfReturnsVirtualPivotWorkspace not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/shelf-returns/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/ShelfReturnsVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/pivot\/defect|wave 4/i);
  });

  it("universal-returns redirects to shelf-returns VP", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/universal-returns/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/redirect\(/);
    expect(page).toMatch(/\/reports\/shelf-returns/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/vozvrat_s_polki|shelf-returns/i);
  });

  it("flat builder lists design columns", async () => {
    const { buildShelfReturnsFlatPivotConfig, SHELF_RETURNS_DEFAULT_FLAT_FIELD_IDS } = await import(
      "../components/reports/shelf-returns/shelf-returns-pivot-fields"
    );
    const cfg = buildShelfReturnsFlatPivotConfig();
    expect(cfg.options.layoutForm).toBe("flat");
    expect(cfg.rows).toEqual([...SHELF_RETURNS_DEFAULT_FLAT_FIELD_IDS]);
  });

  it("filter config has no group_by or search field", () => {
    const src = readFileSync(
      join(frontendRoot, "components/reports/shelf-returns/shelf-returns-filter-config.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/paramKey:\s*["']group_by["']/);
    expect(src).not.toMatch(/kind:\s*["']search["']/);
    expect(src).toMatch(/apiPath:\s*["']shelf-returns["']/);
    expect(src).toMatch(/exportPermission:\s*["']reports\.vozvrat_s_polki\.export["']/);
    expect(src).toMatch(/filterGridCols:\s*9/);
    expect(src).toMatch(/dateTypeAsRadio:\s*true/);
    expect(src).toMatch(/defaultValue:\s*["']shipped_date["']/);
  });

  it("classic apply keeps SUM amount when compact", async () => {
    const { applyShelfReturnsLayoutOptions } = await import(
      "../components/reports/shelf-returns/shelf-returns-pivot-fields"
    );
    const cfg = applyShelfReturnsLayoutOptions(undefined, {
      layoutForm: "compact",
      grandTotals: "both",
      subtotals: "both"
    });
    expect(cfg.options.layoutForm).toBe("compact");
    expect(cfg.options.compactMode).toBe(true);
    expect(cfg.values[0]?.fieldId).toBe("amount");
    expect(cfg.values[0]?.aggregation).toBe("SUM");
  });

  it("workspace uses dataset + toolbar + layout apply + saved dataset id", () => {
    const ws = readFileSync(
      join(frontendRoot, "components/reports/shelf-returns/shelf-returns-virtual-pivot-workspace.tsx"),
      "utf8"
    );
    const hook = readFileSync(
      join(frontendRoot, "components/reports/shelf-returns/use-shelf-returns-pivot.ts"),
      "utf8"
    );
    const saved = readFileSync(
      join(frontendRoot, "components/reports/shelf-returns/shelf-returns-pivot-saved-chrome.tsx"),
      "utf8"
    );
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(hook).toMatch(/\/reports\/shelf-returns\/dataset/);
    expect(ws).toMatch(/usePivot|useShelfReturnsPivot/);
    expect(ws).toMatch(/ShelfReturnsPivotToolbar/);
    expect(ws).toMatch(/applyShelfReturnsLayoutOptions/);
    expect(bridge).toMatch(/SHELF_RETURNS_PIVOT_DATASET_ID\s*=\s*["']shelf_returns["']/);
    expect(saved).toMatch(/SHELF_RETURNS_PIVOT_DATASET_ID/);
  });

  it("workspace shows truncated banner when dataset truncated", () => {
    const ws = readFileSync(
      join(frontendRoot, "components/reports/shelf-returns/shelf-returns-virtual-pivot-workspace.tsx"),
      "utf8"
    );
    expect(ws).toMatch(/datasetQ\.data\?\.truncated/);
    expect(ws).toMatch(/border-amber/);
    expect(ws).toMatch(/показаны|обрезан|из|truncated/i);
  });
});