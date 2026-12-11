import type { BulkExportPrefsStore } from "@/lib/bulk-export-template-prefs";
import { getVisibleTemplates } from "@/lib/bulk-export-template-prefs";
import type { BulkExportCategoryId, BulkExportTemplateDef } from "@/lib/bulk-export-templates";

/** Накладные floor: yuklash/pechat — register yo‘q (registerSheet bo‘lmasa xato). */
export const INVOICES_BULK_CATEGORY_IDS: BulkExportCategoryId[] = [
  "warehouse",
  "expeditor",
  "invoices"
];

/** Preview/print «Накладные»: faqat invoices kategoriyasi (2.1.7). */
export function pickInvoicesPreviewTemplate(
  store: BulkExportPrefsStore
): BulkExportTemplateDef | null {
  const invoices = getVisibleTemplates("invoices", store).filter(
    (t) => t.downloadKind === "nakladnoy"
  );
  return invoices.find((t) => t.id === "inv-2.1.7") ?? invoices[0] ?? null;
}

export function listInvoicesFloorNakladnoyTemplates(
  store: BulkExportPrefsStore
): BulkExportTemplateDef[] {
  const out: BulkExportTemplateDef[] = [];
  for (const cat of INVOICES_BULK_CATEGORY_IDS) {
    for (const t of getVisibleTemplates(cat, store)) {
      if (t.downloadKind === "nakladnoy") out.push(t);
    }
  }
  return out;
}
