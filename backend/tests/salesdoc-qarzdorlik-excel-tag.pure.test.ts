import { describe, expect, it } from "vitest";
import {
  excelObshiyMatchesCardNet,
  planQarzdorlikOrderTags,
  qarzdorlikAlignExpenseNumber,
  qarzdorlikTargetFromExcelRow
} from "../scripts/lib/salesdoc-qarzdorlik-excel-tag.pure";

describe("salesdoc-qarzdorlik-excel-tag.pure", () => {
  it("sums negative Qarzdorlik 2025 + Консигнация as target debt", () => {
    expect(
      qarzdorlikTargetFromExcelRow({ qarzdorlik2025: -6550000, konsignatsiya: 0 })
    ).toBe(6550000);
    expect(
      qarzdorlikTargetFromExcelRow({ qarzdorlik2025: 0, konsignatsiya: -7821000 })
    ).toBe(7821000);
    expect(
      qarzdorlikTargetFromExcelRow({ qarzdorlik2025: -100, konsignatsiya: -50 })
    ).toBe(150);
    expect(qarzdorlikTargetFromExcelRow({ qarzdorlik2025: 0, konsignatsiya: 0 })).toBe(0);
  });

  it("matches Excel Общий to SA card_net within 1 som", () => {
    expect(excelObshiyMatchesCardNet(-7821000, -7821000)).toBe(true);
    expect(excelObshiyMatchesCardNet(-7821000, -7821000.4)).toBe(true);
    expect(excelObshiyMatchesCardNet(-7821000, -7000000)).toBe(false);
  });

  it("tags FIFO orders up to target and reports remainder", () => {
    const plan = planQarzdorlikOrderTags(1, "qq_b1_2320", 7821000, [
      { id: 10, totalSum: 3128000, createdAtMs: 3 },
      { id: 11, totalSum: 1188000, createdAtMs: 2 },
      { id: 12, totalSum: 3505000, createdAtMs: 1 }
    ]);
    expect(plan?.orderIds).toEqual([12, 11, 10]);
    expect(plan?.taggedSum).toBe(7821000);
    expect(plan?.remainder).toBe(0);
  });

  it("leaves remainder when orders are short", () => {
    const plan = planQarzdorlikOrderTags(2, "qq_x", 1000, [
      { id: 1, totalSum: 400, createdAtMs: 1 }
    ]);
    expect(plan?.orderIds).toEqual([1]);
    expect(plan?.taggedSum).toBe(400);
    expect(plan?.remainder).toBe(600);
    expect(qarzdorlikAlignExpenseNumber("qq_x", "sd-qoqon-excel-align")).toBe(
      "sd-qoqon-excel-align-qarz2025-qq_x"
    );
  });
});
