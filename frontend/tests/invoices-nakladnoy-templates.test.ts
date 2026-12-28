import { describe, expect, it } from "vitest";
import { defaultBulkExportPrefsStore } from "@/lib/bulk-export-template-prefs";
import {
  INVOICES_BULK_CATEGORY_IDS,
  listInvoicesFloorNakladnoyTemplates,
  pickInvoicesPreviewTemplate
} from "@/lib/invoices-nakladnoy-templates";

describe("invoices-nakladnoy-templates", () => {
  it("excludes register from floor categories", () => {
    expect(INVOICES_BULK_CATEGORY_IDS.includes("register")).toBe(false);
    expect(INVOICES_BULK_CATEGORY_IDS).toContain("invoices");
  });

  it("preview prefers inv-2.1.7", () => {
    const store = defaultBulkExportPrefsStore();
    const t = pickInvoicesPreviewTemplate(store);
    expect(t?.id).toBe("inv-2.1.7");
  });

  it("lists only nakladnoy download kinds for floor", () => {
    const store = defaultBulkExportPrefsStore();
    const list = listInvoicesFloorNakladnoyTemplates(store);
    expect(list.every((t) => t.downloadKind === "nakladnoy")).toBe(true);
    expect(list.some((t) => t.category === "register")).toBe(false);
  });
});
