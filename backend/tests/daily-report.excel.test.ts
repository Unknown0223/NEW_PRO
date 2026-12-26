import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildKassaWorkbook, buildSalesWorkbook } from "../src/modules/daily-reports/daily-report.excel";
import type { KassaSheet, SalesSheet } from "../src/modules/daily-reports/daily-report.pure";

async function sheetOf(buf: Buffer, name: string) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet(name);
  expect(ws).toBeTruthy();
  return ws!;
}

describe("kassa excel", () => {
  it("sana, ustunlar, Xorazm naqdi va jami o'qiladi", async () => {
    const sheet: KassaSheet = {
      rows: [
        { n: 1, branch: "Andijon", kirim: 5_624_300, naxt: 5_624_300, debt: 173_428_580 },
        { n: 2, branch: "Xorazm", kirim: 3_748_800, naxt: 1_094_800, debt: 66_667_970 },
        { n: 3, branch: "Qoqon", kirim: null, naxt: null, debt: 84_262_500 }
      ],
      totals: { kirim: 9_373_100, naxt: 6_719_100, debt: 324_359_050 }
    };
    const ws = await sheetOf(await buildKassaWorkbook("2026-12-05", sheet), "Kassa");
    expect(ws.getCell("A1").value).toBe("05.12.2026");
    expect(ws.getCell("B2").value).toBe("Филиал");
    expect(ws.getCell("C2").value).toBe("Кирим Касса");
    expect(ws.getCell("D2").value).toBe("Naxt");
    expect(ws.getCell("E2").value).toBe("Дебиторка");
    expect(ws.getCell("B4").value).toBe("Xorazm");
    expect(ws.getCell("C4").value).toBe(3_748_800);
    expect(ws.getCell("D4").value).toBe(1_094_800);
    expect(ws.getCell("C5").value).toBe("—");
    expect(ws.getCell("E6").value).toBe(324_359_050);
    expect(ws.getCell("B6").value).toBe("Итого");
  });
});

describe("savdo excel", () => {
  it("filial summasi va kategoriya ustunlari yonma-yon turadi", async () => {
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
    const ws = await sheetOf(await buildSalesWorkbook("2026-12-04", sales), "Savdo");
    expect(ws.getCell("A1").value).toBe("04.12.2026");
    expect(ws.getCell("A3").value).toBe("Filial");
    expect(ws.getCell("B3").value).toBe("Savdo");
    expect(ws.getCell("C3").value).toBe("Kirim");
    expect(ws.getCell("B4").value).toBe(1_559_800);
    expect(ws.getCell("A5").value).toBe("Итого");
    expect(ws.getCell("A7").value).toBe("Tovarlar, dona");
    expect(ws.getCell("B8").value).toBe("SOF");
    expect(ws.getCell("D8").value).toBe("Prokladki");
    expect(ws.getCell("B9").value).toBe("Naqt");
    expect(ws.getCell("C9").value).toBe("Konsignatsiya");
    expect(ws.getCell("E9").value).toBe("Konsignatsiya");
    expect(ws.getCell("B10").value).toBe(12);
    expect(ws.getCell("C10").value).toBe(13);
    expect(ws.getCell("D10").value).toBe("—");
    expect(ws.getCell("D11").value).toBe(7);
    expect(ws.getCell("E11").value).toBe(111);
    expect(ws.getCell("C12").value).toBe(13);
  });
});
