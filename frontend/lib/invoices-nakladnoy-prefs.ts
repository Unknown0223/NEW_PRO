import {
  DEFAULT_NAKLADNOY_EXPORT_PREFS,
  type NakladnoyExportPrefs,
  type NakladnoyGroupBy
} from "@/lib/order-nakladnoy";

/**
 * Накладные bo‘limidan yuklash: varaqlar ajratilgan,
 * guruh — ekspeditor (yoki sozlamada hudud tanlangan bo‘lsa hudud).
 */
export const INVOICES_NAKLADNOY_DEFAULT_PREFS: NakladnoyExportPrefs = {
  ...DEFAULT_NAKLADNOY_EXPORT_PREFS,
  separateSheets: true,
  groupBy: "expeditor"
};

export function invoicesPreferredGroupBy(
  stored: NakladnoyGroupBy | undefined
): NakladnoyGroupBy {
  if (stored === "territory" || stored === "expeditor" || stored === "agent") return stored;
  return "expeditor";
}

/** Invoices → download/preview: har doim alohida varaqlar; guruh sozlamadan yoki ekspeditor. */
export function invoicesDownloadPrefs(stored: NakladnoyExportPrefs): NakladnoyExportPrefs {
  return {
    codeColumn: stored.codeColumn,
    separateSheets: true,
    groupBy: invoicesPreferredGroupBy(stored.groupBy)
  };
}
