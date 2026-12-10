import { describe, expect, it } from "vitest";
import {
  buildKassaPng,
  buildKassaSvg,
  buildSalesPng,
  buildSalesSvg,
  formatMoneyCell
} from "../src/modules/daily-reports/daily-report.image";
import type { KassaSheet, SalesSheet } from "../src/modules/daily-reports/daily-report.pure";

const kassa: KassaSheet = {
  rows: [
    { n: 1, branch: "Andijon", kirim: 5_624_300, naxt: null, debt: 173_428_580 },
    { n: 2, branch: "Xorazm", kirim: 3_748_800, naxt: 1_094_800, debt: 66_667_970 }
  ],
  totals: { kirim: 9_373_100, naxt: 1_094_800, debt: 240_096_550 }
};

const sales: SalesSheet = {
  moneyRows: [{ branch: "Andijon", savdo: 1_559_800, kirim: 1_559_800 }],
  moneyTotals: { savdo: 1_559_800, kirim: 1_559_800 },
  categories: ["SOF", "Prokladki"],
  pieceRows: [
    { branch: "Andijon", cells: { SOF: { naqt: 12, konsignatsiya: 13 } } },
    { branch: "Namangan", cells: { Prokladki: { naqt: 7, konsignatsiya: 111 } } }
  ],
  pieceTotals: {
    SOF: { naqt: 12, konsignatsiya: 13 },
    Prokladki: { naqt: 7, konsignatsiya: 111 }
  }
};

describe("daily report image", () => {
  it("pul formatini bo'shliq bilan chiqaradi", () => {
    expect(formatMoneyCell(null)).toBe("—");
    expect(formatMoneyCell(1_559_800)).toMatch(/1[\s ]559[\s ]800/);
  });

  it("kassa svg sana va ustunlarni o'z ichiga oladi", () => {
    const svg = buildKassaSvg("2026-12-05", kassa);
    expect(svg).toContain("05.12.2026");
    expect(svg).toContain("Kassa hisoboti");
    expect(svg).toContain("Кирим Касса");
    expect(svg).toContain("Xorazm");
    expect(svg).toContain("Итого");
    expect(svg).toContain("@font-face");
    expect(svg).toContain("ReportSans");
  });

  it("savdo svg kategoriya va filialni ko'rsatadi", () => {
    const svg = buildSalesSvg("2026-12-04", sales);
    expect(svg).toContain("04.12.2026");
    expect(svg).toContain("Savdo hisoboti");
    expect(svg).toContain("SOF");
    expect(svg).toContain("Konsignatsiya");
    expect(svg).toContain("Namangan");
  });

  it("png buffer PNG signature bilan chiqadi", async () => {
    const kassaPng = await buildKassaPng("2026-12-05", kassa);
    const salesPng = await buildSalesPng("2026-12-04", sales);
    expect(kassaPng.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(salesPng.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(kassaPng.length).toBeGreaterThan(1000);
    expect(salesPng.length).toBeGreaterThan(1000);
  });
});
