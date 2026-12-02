/**
 * SalesDoc «Отчёты» leftovers without a SALEC domain — permanently deferred.
 * Re-checked 2026-12-02 with inventory-dashboard / lot-balances VP ship:
 * still no feedback ratings store, no NR report in SD menu dump, no tara documents module.
 */
export type ReportMenuStub = { slug: string; label: string; reason: string };

export const REPORT_MENU_STUBS: ReportMenuStub[] = [
  {
    slug: "feedback",
    label: "Отчёт обратной связи (бот акт сверки)",
    reason:
      "В SALEC нет домена рейтингов/обратной связи бота акта сверки (SalesDoc /report/feedbackReport); данных и API нет — VP/Flat собрать нельзя."
  },
  {
    slug: "nr",
    label: "НР отчёты",
    reason:
      "В SalesDoc меню (probe 01-menu-all) соответствующий отчёт не найден; домен НР в SALEC отсутствует."
  },
  {
    slug: "tare",
    label: "По тарам",
    reason:
      "Нужен модуль тары (SalesDoc /clients/taradoc). В SALEC есть только тип оборудования «Тара» в справочнике — этого недостаточно для отчёта по тарам."
  }
];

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
