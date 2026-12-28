import { describe, expect, it } from "vitest";
import { normalizeBulkDownloadFilename } from "@/lib/bulk-export-download";

describe("normalizeBulkDownloadFilename", () => {
  it("forces legacy .zip name to .xlsx (single workbook download)", () => {
    expect(normalizeBulkDownloadFilename("zagruzka_2026-12-03.zip")).toBe(
      "zagruzka_2026-12-03.xlsx"
    );
  });

  it("repairs accidental .zip.xlsx to .xlsx", () => {
    expect(normalizeBulkDownloadFilename("zagruzka_2026-12-03.zip.xlsx")).toBe(
      "zagruzka_2026-12-03.xlsx"
    );
  });

  it("keeps or adds .xlsx for workbooks", () => {
    expect(normalizeBulkDownloadFilename("report.xlsx")).toBe("report.xlsx");
    expect(normalizeBulkDownloadFilename("report")).toBe("report.xlsx");
  });
});
