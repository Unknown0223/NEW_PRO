import { describe, expect, it } from "vitest";
import {
  EXCEL_SYNC_BRANCHES,
  parseExcelSyncBranchArg
} from "../scripts/lib/salesdoc-excel-branch-cfg";

describe("salesdoc-excel-branch-cfg", () => {
  it("pins Namangan default xlsx to 02_38_25 Нет срока", () => {
    expect(EXCEL_SYNC_BRANCHES.namangan.defaultXlsx).toContain(
      "03.12.2026 02_38_25.xlsx"
    );
    expect(EXCEL_SYNC_BRANCHES.namangan.alignPrefix).toBe(
      "sd-namangan-excel-align"
    );
  });

  it("parses --branch and rejects unknown", () => {
    expect(parseExcelSyncBranchArg(["--branch", "namangan"])).toBe("namangan");
    expect(parseExcelSyncBranchArg([])).toBe("andijon");
    expect(() => parseExcelSyncBranchArg(["--branch", "buxoro"])).toThrow(
      /andijon\|namangan\|qoqon/
    );
  });
});
