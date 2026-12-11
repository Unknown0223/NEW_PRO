import { describe, expect, it } from "vitest";
import { BULK_EXPORT_CATEGORIES } from "@/lib/bulk-export-templates";
import { defaultBulkExportPrefsStore } from "@/lib/bulk-export-template-prefs";

describe("bulk-export-template-prefs defaults", () => {
  it("enables every Загруз экспедитор template by default", () => {
    const store = defaultBulkExportPrefsStore();
    const expeditor = BULK_EXPORT_CATEGORIES.find((c) => c.id === "expeditor")!;
    expect(expeditor.templates.length).toBeGreaterThan(5);
    for (const t of expeditor.templates) {
      expect(store.expeditor.enabled[t.id], t.id).toBe(true);
    }
  });

  it("enables every Загруз зав.склада warehouse template by default", () => {
    const store = defaultBulkExportPrefsStore();
    const warehouse = BULK_EXPORT_CATEGORIES.find((c) => c.id === "warehouse")!;
    for (const t of warehouse.templates) {
      expect(store.warehouse.enabled[t.id], t.id).toBe(true);
    }
  });
});
