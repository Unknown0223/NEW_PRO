import { describe, expect, it } from "vitest";
import {
  INVOICES_NAKLADNOY_DEFAULT_PREFS,
  invoicesDownloadPrefs,
  invoicesPreferredGroupBy
} from "@/lib/invoices-nakladnoy-prefs";

describe("invoices-nakladnoy-prefs", () => {
  it("defaults: separate sheets + expeditor", () => {
    expect(INVOICES_NAKLADNOY_DEFAULT_PREFS.separateSheets).toBe(true);
    expect(INVOICES_NAKLADNOY_DEFAULT_PREFS.groupBy).toBe("expeditor");
  });

  it("preferred groupBy falls back to expeditor", () => {
    expect(invoicesPreferredGroupBy(undefined)).toBe("expeditor");
    expect(invoicesPreferredGroupBy("agent")).toBe("agent");
    expect(invoicesPreferredGroupBy("territory")).toBe("territory");
  });

  it("download prefs force separateSheets", () => {
    const out = invoicesDownloadPrefs({
      codeColumn: "barcode",
      separateSheets: false,
      groupBy: "agent"
    });
    expect(out).toEqual({
      codeColumn: "barcode",
      separateSheets: true,
      groupBy: "agent"
    });
  });
});
