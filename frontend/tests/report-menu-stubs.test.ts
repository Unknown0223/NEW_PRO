import { describe, expect, it } from "vitest";
import {
  REPORT_MENU_STUBS,
  REPORT_STUB_FALLBACK_REASON,
  reportStubReason,
  reportStubTitle
} from "@/lib/report-menu-stubs";
import { dashboardClientsNav, dashboardReportsNav } from "@/components/dashboard/nav-config";
import { NAV_PERM } from "@/components/dashboard/nav-permission-keys";

describe("report-menu-stubs (no intentional leftovers)", () => {
  it("keeps REPORT_MENU_STUBS empty — feedback/nr/tare are real pages", () => {
    expect(REPORT_MENU_STUBS).toEqual([]);
  });

  it("falls back safely for unknown soon slug", () => {
    expect(reportStubTitle("nope")).toBe("Отчёт");
    expect(reportStubReason("nope")).toBe(REPORT_STUB_FALLBACK_REASON);
  });

  it("nav points at real report routes (not /reports/soon/...)", () => {
    const hrefs = dashboardReportsNav.items.map((i) => i.href);
    expect(hrefs).toContain("/reports/feedback");
    expect(hrefs).toContain("/reports/nr");
    expect(hrefs).toContain("/reports/tare");
    expect(hrefs.every((h) => !h.includes("/reports/soon/"))).toBe(true);

    const tareClient = dashboardClientsNav.items.find((i) => i.label === "Отчёт по таре");
    expect(tareClient?.href).toBe("/reports/tare");
    expect(tareClient?.showIfAnyPermission).toEqual([...NAV_PERM.reportTare]);
  });
});
