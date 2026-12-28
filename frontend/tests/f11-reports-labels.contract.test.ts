import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = (rel: string) => readFileSync(join(__dirname, "..", rel), "utf8");

describe("F11 report and dashboard picker labels", () => {
  it("client-sales-2 excel agent cell is name only", () => {
    const text = src("components/reports/client-sales-2/client-columns.ts");
    expect(text).not.toMatch(/\$\{r\.agent_name\} \(\$\{r\.agent_code\}\)/);
    expect(text).toMatch(/agent_name/);
  });

  it("GPS monitoring list, header, panel and telemetry use names", () => {
    const workspace = src("components/gps-monitoring/gps-monitoring-workspace.tsx");
    const panel = src("components/gps-monitoring/monitoring-panel.tsx");
    expect(workspace).not.toMatch(/\$\{selected\.code\} · \$\{selected\.name\}/);
    expect(panel).not.toMatch(/\{employee\.code\} \[\{employee\.name\}\]/);
    expect(panel).not.toMatch(/Данные телеметрии: \{employee\.code\}/);
    expect(panel).not.toMatch(/\{s\.employee\.code\} · \(\{s\.employee\.territory\}\)/);
    expect(panel).not.toMatch(/text-\[10px\] text-ink-soft">\{s\.employee\.code\}/);
    expect(panel).toMatch(/\$\{e\.code\} \$\{e\.name\}/);
  });

  it("GPS map pin, toast and CSV file name may keep code", () => {
    const workspace = src("components/gps-monitoring/gps-monitoring-workspace.tsx");
    const map = src("components/gps-monitoring/map-view.tsx");
    const panel = src("components/gps-monitoring/monitoring-panel.tsx");
    expect(workspace).toMatch(/toast\(`\$\{e\.code\}/);
    expect(map).toMatch(/hintContent: `\$\{a\.code\} · \$\{a\.name\}`/);
    expect(panel).toMatch(/mini_\$\{employee\.code\}/);
  });

  it("dashboard payment fallback titles use catalog labels", () => {
    const text = src("components/dashboard/dashboard-home.tsx");
    expect(text).toMatch(/resolvePaymentMethodDisplayLabel/);
    expect(text).not.toMatch(/return \{ id, title: id, searchText: id \}/);
  });

  it("income report direction picker keeps stored value and shows catalog name", () => {
    const text = src("components/reports/income-report-workspace.tsx");
    expect(text).toMatch(/tradeDirectionVisibleName/);
    expect(text).toMatch(/searchText/);
  });

  it("expeditors dashboard table stays name only", () => {
    const text = src("components/dashboard/expeditors-group-table.tsx");
    expect(text).toMatch(/\{r\.name\}/);
    expect(text).not.toMatch(/\{r\.code\}/);
  });
});
