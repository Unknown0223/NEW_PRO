/** НР отчёты — empty domain shell (SalesDoc slot; no SALEC NR ledger yet). */
import * as XLSX from "xlsx";
import { sheetFromAoa } from "../../lib/excel-aoa";
import {
  emptyNrReport,
  NR_REPORT_HEADERS,
  parseNrReportQuery,
  type NrReportFilters
} from "./nr-report.pure";

export type { NrReportFilters };
export { parseNrReportQuery } from "./nr-report.pure";

export async function getNrReportFilterOptions(_tenantId: number) {
  return {
    categories: [] as Array<{ id: string; label: string }>
  };
}

export async function getNrReport(tenantId: number, f: NrReportFilters) {
  void tenantId;
  return emptyNrReport(f);
}

export async function exportNrReportXlsx(
  tenantId: number,
  rawQ: Record<string, string | undefined>
): Promise<{ buffer: Buffer; total: number; truncated: boolean }> {
  const f = parseNrReportQuery({ ...rawQ, page: "1", limit: "5000" });
  const report = await getNrReport(tenantId, f);
  const wb = XLSX.utils.book_new();
  const ws = sheetFromAoa([[...NR_REPORT_HEADERS]]);
  ws["!cols"] = NR_REPORT_HEADERS.map(() => ({ wch: 14 }));
  XLSX.utils.book_append_sheet(wb, ws, "НР");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return { buffer, total: report.total, truncated: false };
}
