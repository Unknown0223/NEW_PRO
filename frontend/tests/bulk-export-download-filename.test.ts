import { describe, expect, it } from "vitest";
import { normalizeBulkDownloadFilename } from "@/lib/bulk-export-download";

describe("normalizeBulkDownloadFilename", () => {
  it("keeps .zip (merge fallback archive)", () => {
    expect(normalizeBulkDownloadFilename("zagruzka_2026-12-03.zip")).toBe(
      "zagruzka_2026-12-03.zip"
    );
  });

  it("repairs accidental .zip.xlsx", () => {
    expect(normalizeBulkDownloadFilename("zagruzka_2026-12-03.zip.xlsx")).toBe(
      "zagruzka_2026-12-03.zip"
    );
  });

  it("keeps or adds .xlsx for workbooks", () => {
    expect(normalizeBulkDownloadFilename("report.xlsx")).toBe("report.xlsx");
    expect(normalizeBulkDownloadFilename("report")).toBe("report.xlsx");
  });
});
