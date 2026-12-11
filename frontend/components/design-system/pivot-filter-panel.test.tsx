import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FILTER_PANEL } from "@/components/pivot/PivotFilters/filter-panel-chrome";
import {
  PivotFilterPanel,
  PIVOT_FILTER_PANEL_CLASS
} from "./pivot-filter-panel";

describe("PivotFilterPanel", () => {
  it("exposes data-slot and shared panel class for dataset filter chrome", () => {
    render(
      <PivotFilterPanel className={PIVOT_FILTER_PANEL_CLASS}>
        <span>Фильтры</span>
      </PivotFilterPanel>
    );
    const panel = screen.getByText("Фильтры").parentElement;
    expect(panel).toHaveAttribute("data-slot", "pivot-filter-panel");
    expect(panel?.className).toContain("rounded");
    expect(panel?.className).toContain("border");
    expect(PIVOT_FILTER_PANEL_CLASS).toMatch(/bg-\[var\(--salec-color-surface-card\)\]|bg-card/);
  });

  it("maps FILTER_PANEL chrome to salec CSS variables (no raw hex)", () => {
    for (const value of Object.values(FILTER_PANEL)) {
      expect(value).toMatch(/^var\(--salec-color-/);
      expect(value).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    }
  });

  it("FlatReportFilters wraps chrome in PivotFilterPanel", () => {
    const src = readFileSync(
      join(__dirname, "../reports/flat-report/flat-report-filters.tsx"),
      "utf8"
    );
    expect(src).toMatch(/PivotFilterPanel/);
    expect(src).toMatch(/PIVOT_FILTER_PANEL_CLASS/);
    expect(src).not.toMatch(/className="space-y-2 rounded border bg-card p-3"/);
  });

  it("ReportBuilderDatasetFiltersPanel uses PivotFilterPanel shell", () => {
    const src = readFileSync(
      join(__dirname, "../reports/report-builder-dataset-filters.tsx"),
      "utf8"
    );
    expect(src).toMatch(/PivotFilterPanel/);
    expect(src).toMatch(/PIVOT_FILTER_PANEL_CLASS/);
  });

  it("WDR report-builder filters panel uses PivotFilterPanel shell", () => {
    const src = readFileSync(
      join(__dirname, "../reports/wdr/wdr-report-builder-filters-panel.tsx"),
      "utf8"
    );
    expect(src).toMatch(/PivotFilterPanel/);
    expect(src).toMatch(/PIVOT_FILTER_PANEL_CLASS/);
    expect(src).not.toMatch(/from "@\/components\/ui\/card"/);
  });
});
