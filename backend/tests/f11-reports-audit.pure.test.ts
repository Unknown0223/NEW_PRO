import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";
import { cs2ClientExportRow } from "../src/modules/reports/client-sales-2-client-columns.pure";
import { agentLabel, matchesSearch } from "../src/modules/reports/visit-totals.helpers";
import {
  gpsEmployeeSegment,
  mergeLabeledAmountRows,
  reportStaffDisplayName,
  tradeDirectionLabelFromStored
} from "../src/modules/reports/report-display-labels.pure";
import { applyReportBuilderRowDisplayLabels } from "../src/modules/report-builder/report-builder.display-labels.pure";

const src = (rel: string) => readFileSync(join(__dirname, "../src", rel), "utf8");

describe("F11 reports RBAC matchRule", () => {
  it("sales-monitoring accepts plan_fakt view as well as prodazhi", () => {
    const anyOf = matchRule("GET", "/api/:slug/dashboard/sales-monitoring/summary")?.anyOf ?? [];
    expect(anyOf).toContain("dashboard.plan_fakt.view");
    expect(anyOf).toContain("dashboard.prodazhi.view");
  });

  it("GPS delivery report guard stays on reports.gps.view", () => {
    expect(matchRule("GET", "/api/:slug/reports/gps-delivery-routes")?.anyOf).toEqual(["reports.gps.view"]);
  });

  it("report builder saved restore requires konstruktor update", () => {
    expect(matchRule("POST", "/api/:slug/reports/report-builder/saved/:id/restore")?.anyOf).toEqual([
      "reports.konstruktor.update"
    ]);
  });
});

describe("F11 report display names", () => {
  it("cs2 excel agent cell is name only", () => {
    const row = cs2ClientExportRow({
      client_id: 7,
      client_name: "Mijoz",
      category: "A",
      amount: "100",
      qty: "2",
      volume: "1",
      agent_name: "Agent",
      agent_code: "AG1",
      territory: "T"
    });
    expect(row[9]).toBe("Agent");
  });

  it("visit totals agent label is name, search still matches code", () => {
    expect(agentLabel("Дилшод", "AG-01")).toBe("Дилшод");
    expect(agentLabel("  ", "AG-01")).toBe("AG-01");
    expect(matchesSearch("Дилшод AG-01", "ag-01")).toBe(true);
    expect(reportStaffDisplayName("Дилшод", "AG-01")).toBe("Дилшод");
  });

  it("maps stored trade direction and sales channel codes to catalog names", () => {
    const dirs = [{ name: "Розница", code: "RET" }];
    const channels = [{ name: "B.SALOONS", code: "BSALOONS" }];
    expect(tradeDirectionLabelFromStored("RET", dirs)).toBe("Розница");
    expect(tradeDirectionLabelFromStored("Розница", dirs)).toBe("Розница");
    expect(gpsEmployeeSegment("RET", dirs, "Andijon", "AGE")).toBe("Розница");
    const merged = mergeLabeledAmountRows(
      [
        { key: "BSALOONS", amount: 10 },
        { key: "B.SALOONS", amount: 5 }
      ],
      (raw) => channels.find((c) => c.code === raw || c.name === raw)?.name ?? raw
    );
    expect(merged).toEqual([{ key: "B.SALOONS", amount: 15 }]);
  });

  it("report builder maps sales_channel stored code to catalog name", () => {
    const [row] = applyReportBuilderRowDisplayLabels(
      [{ sales_channel: "BSALOONS", trade_direction: "RET" }],
      [],
      [],
      {
        salesChannels: [{ name: "B.SALOONS", code: "BSALOONS" }],
        tradeDirections: [{ name: "Розница", code: "RET" }]
      }
    );
    expect(row?.sales_channel).toBe("B.SALOONS");
    expect(row?.trade_direction).toBe("Розница");
  });
});

describe("F11 tenant and GPS handler contracts", () => {
  it("reports, dashboard, builder and daily-reports routes bind tenant context", () => {
    expect(src("modules/reports/reports.route.gps.ts")).toMatch(/ensureTenantContext/);
    expect(src("modules/reports/reports.route.builder.ts")).toMatch(/ensureTenantContext/);
    expect(src("modules/dashboard/dashboard.routes.sales-monitoring.ts")).toMatch(/ensureTenantContext/);
    expect(src("modules/daily-reports/daily-report.route.ts")).toMatch(/ensureTenantContext/);
    expect(src("modules/gps-monitoring/gps-monitoring.route.ts")).toMatch(/ensureTenantContext/);
  });

  it("saved configs stay tenant scoped", () => {
    expect(src("modules/report-builder/report-builder.saved.ts")).toMatch(/tenant_id: tenantId/);
  });

  it("shelf-returns prefers catalog direction name over stored code", () => {
    const text = src("modules/reports/shelf-returns.report.ts");
    expect(text).toMatch(/NULLIF\(td\.name/);
    expect(text.indexOf("NULLIF(td.name")).toBeLessThan(text.indexOf("NULLIF(ag.trade_direction"));
  });
});
