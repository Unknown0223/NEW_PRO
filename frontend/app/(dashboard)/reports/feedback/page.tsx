"use client";

/**
 * FlatReport — обратная связь бота акта сверки (SalesDoc feedbackReport).
 * Domain store пока пуст — колонки + «Нет данных».
 */
import { FlatReportPage } from "@/components/reports/flat-report/flat-report-page";
import type { FlatReportConfig } from "@/components/reports/flat-report/types";

const config: FlatReportConfig = {
  title: "Отчёт обратной связи (бот акт сверки)",
  description: "Оценки и комментарии по акту сверки (SalesDoc /report/feedbackReport).",
  apiPath: "feedback",
  exportPermission: "reports.obratnoy_svyazi.export",
  exportFilename: "obratnaya-svyaz.xlsx",
  tablePrefsId: "report.feedback.v1",
  filterGridCols: 9,
  filterFields: [
    { kind: "dateRange" },
    { kind: "search", paramKey: "search", placeholder: "Поиск…" }
  ],
  columns: [
    { key: "created_at", header: "Дата" },
    { key: "client_name", header: "Клиент", cellClassName: "font-medium" },
    { key: "agent_name", header: "Агент" },
    { key: "act_period_from", header: "Период акта с" },
    { key: "act_period_to", header: "Период акта по" },
    { key: "rating", header: "Оценка", align: "right" },
    { key: "comment", header: "Комментарий" },
    { key: "channel", header: "Канал" }
  ],
  totalsKeys: ["response_count"],
  totalsLabels: { response_count: "Ответов" },
  rowKey: "created_at",
  countLabel: "Строк",
  showTableFooter: false
};

export default function ReportFeedbackPage() {
  return <FlatReportPage {...config} />;
}
