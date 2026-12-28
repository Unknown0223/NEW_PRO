import { describe, expect, it } from "vitest";
import { BULK_EXPORT_CATEGORIES, findBulkExportTemplate } from "@/lib/bulk-export-templates";
import { DEFAULT_INVOICE_TEMPLATE_SETTINGS } from "@/lib/bulk-export-template-settings";
import { defaultBulkExportPrefsStore } from "@/lib/bulk-export-template-prefs";

describe("invoice bulk-export templates (honest catalog)", () => {
  const invoices = BULK_EXPORT_CATEGORIES.find((c) => c.id === "invoices")!;

  it("only lists backend-backed 2.1.7 (no fake 2.1.0–2.1.6 / macro / vat)", () => {
    const ids = invoices.templates.map((t) => t.id);
    expect(ids).toEqual(["inv-2.1.7"]);
    expect(ids.some((id) => /^inv-2\.1\.[0-6]$/.test(id))).toBe(false);
    expect(ids.includes("inv-macro")).toBe(false);
    expect(ids.includes("inv-vat")).toBe(false);
  });

  it("2.1.7 maps to nakladnoy_expeditor without warehouse layout", () => {
    const t = findBulkExportTemplate("invoices", "inv-2.1.7");
    expect(t?.apiTemplate).toBe("nakladnoy_expeditor");
    expect(t?.warehouseLayout).toBeUndefined();
    expect(t?.downloadKind).toBe("nakladnoy");
  });

  it("invoice template settings default groupBy is expeditor", () => {
    expect(DEFAULT_INVOICE_TEMPLATE_SETTINGS.groupBy).toBe("expeditor");
  });

  it("default prefs enable only 2.1.7 for invoices", () => {
    const store = defaultBulkExportPrefsStore();
    expect(store.invoices.enabled["inv-2.1.7"]).toBe(true);
    expect(Object.keys(store.invoices.enabled)).toEqual(["inv-2.1.7"]);
  });
});
