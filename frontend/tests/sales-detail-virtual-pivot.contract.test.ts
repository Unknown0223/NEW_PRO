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

describe("sales-detail Virtual Pivot contract", () => {
  it("page uses SalesDetailVirtualPivotWorkspace not FlatReportPage", () => {
    const page = readFileSync(
      join(frontendRoot, "app/(dashboard)/reports/sales-detail/page.tsx"),
      "utf8"
    );
    expect(page).toMatch(/SalesDetailVirtualPivotWorkspace/);
    expect(page).not.toMatch(/FlatReportPage/);
    expect(page).toMatch(/universal-sales/);
  });

  it("pivot fields match universal-sales grain", async () => {
    const { SALES_DETAIL_PIVOT_FIELDS } = await import(
      "../components/reports/sales-detail/sales-detail-pivot-fields"
    );
    expect(SALES_DETAIL_PIVOT_FIELDS.map((f) => f.id)).toEqual([...STARTER_FIELD_IDS]);
  });

  it("default config is classic SUM line_total", async () => {
    const { buildSalesDetailDefaultPivotConfig } = await import(
      "../components/reports/sales-detail/sales-detail-pivot-fields"
    );
    const cfg = buildSalesDetailDefaultPivotConfig();
    expect(cfg.options.layoutForm).toBe("classic");
    expect(cfg.values[0]?.fieldId).toBe("line_total");
    expect(cfg.values[0]?.aggregation).toBe("SUM");
  });

  it("flat layout lists all design columns", async () => {
    const {
      buildSalesDetailFlatPivotConfig,
      SALES_DETAIL_DEFAULT_FLAT_FIELD_IDS
    } = await import("../components/reports/sales-detail/sales-detail-pivot-fields");
    const cfg = buildSalesDetailFlatPivotConfig();
    expect(cfg.options.layoutForm).toBe("flat");
    expect(cfg.rows).toEqual([...SALES_DETAIL_DEFAULT_FLAT_FIELD_IDS]);
  });

  it("filter config reuses universal-sales apiPath and permissions", () => {
    const src = readFileSync(
      join(frontendRoot, "components/reports/sales-detail/sales-detail-filter-config.ts"),
      "utf8"
    );
    expect(src).toMatch(/apiPath:\s*["']universal-sales["']/);
    expect(src).toMatch(/exportPermission:\s*["']reports\.universalnyy_prodazhi\.export["']/);
    expect(src).toMatch(/Детальный отчёт по продажам/);
  });

  it("bridge exports sales_detail dataset id", async () => {
    const { SALES_DETAIL_PIVOT_DATASET_ID } = await import("@/lib/pivot-bridge");
    expect(SALES_DETAIL_PIVOT_DATASET_ID).toBe("sales_detail");
    const bridge = readFileSync(join(frontendRoot, "lib/pivot-bridge.ts"), "utf8");
    expect(bridge).toMatch(/SALES_DETAIL_PIVOT_DATASET_ID\s*=\s*["']sales_detail["']/);
  });

  it("hook calls universal-sales dataset and filter-options", () => {
    const hook = readFileSync(
      join(frontendRoot, "components/reports/sales-detail/use-sales-detail-pivot.ts"),
      "utf8"
    );
    expect(hook).toMatch(/\/reports\/universal-sales\/dataset/);
    expect(hook).toMatch(/\/reports\/universal-sales\/filter-options/);
    expect(hook).not.toMatch(/\/reports\/sales-detail\//);
  });

  it("workspace wires saved dataset id and layout apply", () => {
    const ws = readFileSync(
      join(
        frontendRoot,
        "components/reports/sales-detail/sales-detail-virtual-pivot-workspace.tsx"
      ),
      "utf8"
    );
    expect(ws).toMatch(/useSalesDetailPivot/);
    expect(ws).toMatch(/applySalesDetailLayoutOptions/);
    expect(ws).toMatch(/SALES_DETAIL_PIVOT_DATASET_ID/);
    expect(ws).toMatch(/reports\.universalnyy_prodazhi\.export/);
  });

  it("nav links sales-detail with universal sales permission", () => {
    const nav = readFileSync(join(frontendRoot, "components/dashboard/nav-config.ts"), "utf8");
    expect(nav).toMatch(/href:\s*["']\/reports\/sales-detail["']/);
    expect(nav).toMatch(/Детальный отчёт по продажам \(Pivot\)/);
    expect(nav).toMatch(/reportUniversalSales/);
  });

  it("compact apply keeps SUM line_total", async () => {
    const { applySalesDetailLayoutOptions } = await import(
      "../components/reports/sales-detail/sales-detail-pivot-fields"
    );
    const cfg = applySalesDetailLayoutOptions(undefined, {
      layoutForm: "compact",
      grandTotals: "both",
      subtotals: "both"
    });
    expect(cfg.options.layoutForm).toBe("compact");
    expect(cfg.values[0]?.fieldId).toBe("line_total");
    expect(cfg.values[0]?.aggregation).toBe("SUM");
  });
});