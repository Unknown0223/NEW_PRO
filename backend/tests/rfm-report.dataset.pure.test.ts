import { describe, expect, it } from "vitest";
import { parseRfmReportQuery } from "../src/modules/reports/rfm-report.service";
import { RFM_PIVOT_FIELDS } from "../src/modules/reports/rfm-report.dataset";

describe("rfm pivot fields", () => {
  it("lists flat design column ids", () => {
    const ids = RFM_PIVOT_FIELDS.map((f) => f.id);
    expect(ids).toContain("client_name");
    expect(ids).toContain("sales_sum");
    expect(ids).toContain("rfm_label");
    expect(RFM_PIVOT_FIELDS.find((f) => f.id === "sales_sum")?.dataType).toBe("number");
  });
});

describe("rfm parseRfmReportQuery (dataset smoke)", () => {
  it("defaults paging", () => {
    const f = parseRfmReportQuery({});
    expect(f.page).toBe(1);
    expect(f.limit).toBe(50);
  });
});