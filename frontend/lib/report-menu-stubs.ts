/**
 * SalesDoc «Отчёты» intentional leftovers — cleared 2026-12-03.
 * feedback / nr / tare ship as real `/reports/...` pages (empty domain OK for feedback/nr).
 */
export type ReportMenuStub = { slug: string; label: string; reason: string };

/** Must stay empty: nav must not inject `/reports/soon/...` stubs. */
export const REPORT_MENU_STUBS: ReportMenuStub[] = [];

export const REPORT_STUB_FALLBACK_REASON =
  "Раздел пока недоступен. Функции появятся после появления домена.";

function findStub(slug: string): ReportMenuStub | undefined {
  return REPORT_MENU_STUBS.find((x) => x.slug === slug);
}

export function reportStubTitle(slug: string) {
  return findStub(slug)?.label ?? "Отчёт";
}

export function reportStubReason(slug: string) {
  return findStub(slug)?.reason ?? REPORT_STUB_FALLBACK_REASON;
}
