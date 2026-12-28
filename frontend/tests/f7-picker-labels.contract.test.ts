import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");
const repoRoot = join(frontendRoot, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

function mobile(rel: string): string {
  return readFileSync(join(repoRoot, "mobile", rel), "utf8");
}

describe("F7 field labels hide codes when a name exists", () => {
  it("dashboard expeditors table does not print code under the name", () => {
    const text = src("components/dashboard/expeditors-group-table.tsx");
    expect(text).not.toMatch(/text-muted-foreground">\{r\.code\}/);
    expect(text).toMatch(/\{r\.name\}/);
  });

  it("GPS report expeditor picker title is the label, search keeps code", () => {
    const text = src("app/(dashboard)/reports/gps/page.tsx");
    expect(text).toMatch(/searchText: \[e\.name, e\.code\]/);
    expect(text).toMatch(/title: e\.label/);
  });

  it("visit planner and client map staff pickers use staffPickerDisplayName", () => {
    expect(src("components/clients/visit-planner/client-visit-planner-workspace.tsx")).toMatch(
      /staffPickerDisplayName/
    );
    expect(src("components/clients/map/client-map-workspace.tsx")).toMatch(/staffPickerDisplayName/);
    expect(src("components/clients/map/client-map-workspace.tsx")).not.toMatch(/settings\/profile/);
    expect(src("components/clients/map/client-map-workspace.tsx")).toMatch(/territory_nodes/);
  });

  it("GPS map sidebar item is permission-gated", () => {
    expect(src("components/dashboard/nav-config.ts")).toMatch(
      /href: "\/reports\/gps\/map".*NAV_PERM\.gpsMonitoring/
    );
  });

  it("mobile agent KPI and cashier subtitles do not join name with code", () => {
    expect(mobile("lib/features/agent/orders/agent_orders_page.dart")).not.toMatch(
      /\$\{u\.name\} · \$code/
    );
    expect(mobile("lib/features/agent/kpi/kpi_format.dart")).toMatch(
      /if \(name\.isNotEmpty\) return '\$name · сегодня и месяц'/
    );
    expect(mobile("lib/features/cashier/bank_transfer_inbox_detail_page.dart")).not.toMatch(
      /if \(c\['client_code'\] != null\) 'код \$\{c\['client_code'\]\}'/
    );
  });

  it("expeditor deliveries show product code only when the name is empty", () => {
    const text = mobile("lib/features/expeditor/deliveries/expeditor_deliveries_page.dart");
    expect(text).toMatch(/name\.isEmpty && code != null/);
    expect(text).not.toMatch(/if \(code != null && code\.isNotEmpty\) code,/);
  });

  it("expeditor returns show product name without SKU when name exists", () => {
    expect(mobile("lib/features/expeditor/returns/expeditor_returns_page.dart")).toMatch(
      /it\['product_name'\] \?\? it\['sku'\]/
    );
    expect(mobile("lib/features/expeditor/returns/expeditor_return_by_order_page.dart")).not.toMatch(
      /\$\{p\['name'\]\}[\s\S]{0,80}p\['sku'\]/
    );
  });
});
