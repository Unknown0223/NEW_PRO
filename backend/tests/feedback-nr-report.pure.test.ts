import { describe, expect, it } from "vitest";
import {
  emptyFeedbackReport,
  FEEDBACK_REPORT_HEADERS,
  parseFeedbackReportQuery
} from "../src/modules/reports/feedback-report.pure";
import {
  emptyNrReport,
  NR_REPORT_HEADERS,
  parseNrReportQuery
} from "../src/modules/reports/nr-report.pure";

describe("feedback / nr empty-domain shells", () => {
  it("feedback returns empty rows with response_count total", () => {
    const f = parseFeedbackReportQuery({ page: "1", limit: "20" });
    const report = emptyFeedbackReport(f);
    expect(report.rows).toEqual([]);
    expect(report.total).toBe(0);
    expect(report.totals).toEqual({ response_count: 0 });
    expect(FEEDBACK_REPORT_HEADERS.length).toBeGreaterThanOrEqual(6);
  });

  it("nr returns empty rows with qty/amount totals", () => {
    const f = parseNrReportQuery({ page: "1", limit: "20" });
    const report = emptyNrReport(f);
    expect(report.rows).toEqual([]);
    expect(report.total).toBe(0);
    expect(report.totals).toEqual({ row_count: 0, qty_sum: 0, amount_sum: 0 });
    expect(NR_REPORT_HEADERS).toContain("Категория НР");
  });
});
