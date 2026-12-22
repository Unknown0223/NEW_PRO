import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

const STARTER_FIELD_IDS = [
  "order_id",
  "order_status",
  "product_name",
  "sku",
  "category_name",
  "client_name",
  "client_category",
  "agent_name",
  "qty",
  "volume_m3",
  "line_total",
  "created_at",
  "shipped_at"
] as const;

describe("universal-sales Virtual Pivot contract", () => {
  it("page uses UniversalSalesVirtualPivotWorkspace not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/universal-sales/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/UniversalSalesVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).not.toMatch(/MetricSwitch/);
    expect(page).not.toMatch(/TableColumnSettingsDialog/);
  });
  it("pivot fields match backend starter ids", async () => {
    const { UNIVERSAL_SALES_PIVOT_FIELDS } = await import(
      "../components/reports/universal-sales/universal-sales-pivot-fields"
    );
    expect(UNIVERSAL_SALES_PIVOT_FIELDS.map((f) => f.id)).toEqual([...STARTER_FIELD_IDS]);
    expect(UNIVERSAL_SALES_PIVOT_FIELDS.find((f) => f.id === "qty")?.dataType).toBe("number");
  });

  it("flat builder lists design columns", async () => {
    const {
      buildUniversalSalesFlatPivotConfig,
      UNIVERSAL_SALES_DEFAULT_FLAT_FIELD_IDS
    } = await import("../components/reports/universal-sales/universal-sales-pivot-fields");
    const cfg = buildUniversalSalesFlatPivotConfig();
    expect(cfg.options.layoutForm).toBe("flat");
    expect(cfg.rows).toEqual([...UNIVERSAL_SALES_DEFAULT_FLAT_FIELD_IDS]);
  });

  it("filter config has no group_by or search field", () => {
    const src = readFileSync(
      join(frontendRoot, "components/reports/universal-sales/universal-sales-filter-config.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/paramKey:\s*["']group_by["']/);
    expect(src).not.toMatch(/kind:\s*["']search["']/);
    expect(src).toMatch(/apiPath:\s*["']universal-sales["']/);
    expect(src).toMatch(/exportPermission:\s*["']reports\.universalnyy_prodazhi\.export["']/);
    expect(src).toMatch(/dateTypeAsRadio:\s*true/);
    expect(src).toMatch(/defaultValue:\s*["']order_date["']/);
    expect(src).toMatch(/placeholder:\s*"Зона"/);
    expect(src).toMatch(/placeholder:\s*"Область"/);
    expect(src).toMatch(/placeholder:\s*"Город"/);
  });

  it("bridge exports universal_sales dataset id", async () => {
    const { UNIVERSAL_SALES_PIVOT_DATASET_ID } = await import("@/lib/pivot-bridge");
    expect(UNIVERSAL_SALES_PIVOT_DATASET_ID).toBe("universal_sales");
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/UNIVERSAL_SALES_PIVOT_DATASET_ID\s*=\s*["']universal_sales["']/);
  });

  it("classic apply keeps SUM qty when compact", async () => {
    const { applyUniversalSalesLayoutOptions } = await import(
      "../components/reports/universal-sales/universal-sales-pivot-fields"
    );
    const cfg = applyUniversalSalesLayoutOptions(undefined, {
      layoutForm: "compact",
      grandTotals: "both",
      subtotals: "both"
    });
    expect(cfg.options.layoutForm).toBe("compact");
    expect(cfg.options.compactMode).toBe(true);
    expect(cfg.values[0]?.fieldId).toBe("qty");
    expect(cfg.values[0]?.aggregation).toBe("SUM");
  });

  it("workspace uses dataset + toolbar + layout apply + saved dataset id", () => {
    const ws = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-sales/universal-sales-virtual-pivot-workspace.tsx"
      ),
      "utf8"
    );
    const hook = readFileSync(
      join(frontendRoot, "components/reports/universal-sales/use-universal-sales-pivot.ts"),
      "utf8"
    );
    const saved = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-sales/universal-sales-pivot-saved-chrome.tsx"
      ),
      "utf8"
    );
    expect(hook).toMatch(/\/reports\/universal-sales\/dataset/);
    expect(ws).toMatch(/usePivot|useUniversalSalesPivot/);
    expect(ws).toMatch(/UniversalSalesPivotToolbar/);
    expect(ws).toMatch(/applyUniversalSalesLayoutOptions/);
    expect(ws).toMatch(/reports\.universalnyy_prodazhi\.export/);
    expect(saved).toMatch(/UNIVERSAL_SALES_PIVOT_DATASET_ID/);
  });

  it("workspace shows truncated banner when dataset truncated", () => {
    const ws = readFileSync(
      join(
        frontendRoot,
        "components/reports/universal-sales/universal-sales-virtual-pivot-workspace.tsx"
      ),
      "utf8"
    );
    expect(ws).toMatch(/datasetQ\.data\?\.truncated/);
    expect(ws).toMatch(/border-amber/);
    expect(ws).toMatch(/показаны|обрезан|из|truncated/i);
  });
});