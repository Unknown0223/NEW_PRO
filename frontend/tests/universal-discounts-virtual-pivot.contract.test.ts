import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

describe("universal-discounts Virtual Pivot contract", () => {
  it("page uses UniversalDiscountsVirtualPivotWorkspace not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/universal-discounts/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/UniversalDiscountsVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
  });

  it("discount-detail redirects to universal-discounts", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/discount-detail/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/redirect\(/);
    expect(page).toMatch(/\/reports\/universal-discounts/);
    expect(page).not.toMatch(/FlatReportPage/);
  });

  it("flat builder lists design columns", async () => {
    const {
      buildUniversalDiscountsFlatPivotConfig,
      UNIVERSAL_DISCOUNTS_DEFAULT_FLAT_FIELD_IDS
    } = await import(
      "../components/reports/universal-discounts/universal-discounts-pivot-fields"
    );
    const cfg = buildUniversalDiscountsFlatPivotConfig();
    expect(cfg.options.layoutForm).toBe("flat");
    expect(cfg.rows).toEqual([...UNIVERSAL_DISCOUNTS_DEFAULT_FLAT_FIELD_IDS]);
  });

  it("filter config has no group_by or search field", () => {
    const src = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-discounts/universal-discounts-filter-config.ts"
      ),
      "utf8"
    );
    expect(src).not.toMatch(/paramKey:\s*["']group_by["']/);
    expect(src).not.toMatch(/kind:\s*["']search["']/);
    expect(src).toMatch(/apiPath:\s*["']universal-discounts["']/);
    expect(src).toMatch(/filterGridCols:\s*9/);
    expect(src).toMatch(/placeholder:\s*"Агент"/);
  });

  it("classic apply keeps SUM discount_sum when compact", async () => {
    const { applyUniversalDiscountsLayoutOptions } = await import(
      "../components/reports/universal-discounts/universal-discounts-pivot-fields"
    );
    const cfg = applyUniversalDiscountsLayoutOptions(undefined, {
      layoutForm: "compact",
      grandTotals: "both",
      subtotals: "both"
    });
    expect(cfg.options.layoutForm).toBe("compact");
    expect(cfg.options.compactMode).toBe(true);
    expect(cfg.values[0]?.fieldId).toBe("discount_sum");
    expect(cfg.values[0]?.aggregation).toBe("SUM");
  });

  it("workspace uses dataset + toolbar + layout apply + saved dataset id", () => {
    const ws = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-discounts/universal-discounts-virtual-pivot-workspace.tsx"
      ),
      "utf8"
    );
    const hook = readFileSync(
      join(frontendRoot, "components/reports/universal-discounts/use-universal-discounts-pivot.ts"),
      "utf8"
    );
    const saved = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-discounts/universal-discounts-pivot-saved-chrome.tsx"
      ),
      "utf8"
    );
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(hook).toMatch(/\/reports\/universal-discounts\/dataset/);
    expect(ws).toMatch(/usePivot|useUniversalDiscountsPivot/);
    expect(ws).toMatch(/UniversalDiscountsPivotToolbar/);
    expect(ws).toMatch(/applyUniversalDiscountsLayoutOptions/);
    expect(bridge).toMatch(
      /UNIVERSAL_DISCOUNTS_PIVOT_DATASET_ID\s*=\s*["']universal_discounts["']/
    );
    expect(saved).toMatch(/UNIVERSAL_DISCOUNTS_PIVOT_DATASET_ID/);
  });

  it("workspace shows truncated banner when dataset truncated", () => {
    const ws = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-discounts/universal-discounts-virtual-pivot-workspace.tsx"
      ),
      "utf8"
    );
    expect(ws).toMatch(/datasetQ\.data\?\.truncated/);
    expect(ws).toMatch(/border-amber/);
    expect(ws).toMatch(/показаны|обрезан|из|truncated/i);
  });
});