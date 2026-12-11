/** Отчёт обратной связи (бот акт сверки) — empty domain shell until bot store exists. */
import * as XLSX from "xlsx";
import { sheetFromAoa } from "../../lib/excel-aoa";
import {
  emptyFeedbackReport,
  FEEDBACK_REPORT_HEADERS,
  parseFeedbackReportQuery,
  type FeedbackReportFilters
} from "./feedback-report.pure";

export type { FeedbackReportFilters };
export { parseFeedbackReportQuery } from "./feedback-report.pure";

export async function getFeedbackReportFilterOptions(_tenantId: number) {
  return {
    channels: [
      { id: "bot", label: "Бот" },
      { id: "web", label: "Веб" }
    ]
  };
}

export async function getFeedbackReport(tenantId: number, f: FeedbackReportFilters) {
  void tenantId;
  return emptyFeedbackReport(f);
}

export async function exportFeedbackReportXlsx(
  tenantId: number,
  rawQ: Record<string, string | undefined>
): Promise<{ buffer: Buffer; total: number; truncated: boolean }> {
  const f = parseFeedbackReportQuery({ ...rawQ, page: "1", limit: "5000" });
  const report = await getFeedbackReport(tenantId, f);
  const wb = XLSX.utils.book_new();
  const ws = sheetFromAoa([[...FEEDBACK_REPORT_HEADERS]]);
  ws["!cols"] = FEEDBACK_REPORT_HEADERS.map(() => ({ wch: 14 }));
  XLSX.utils.book_append_sheet(wb, ws, "Обратная связь");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return { buffer, total: report.total, truncated: false };
}
