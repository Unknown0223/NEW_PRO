import ExcelJS from "exceljs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { prepareZpWorkbook } from "../src/modules/daily-reports/daily-report.zp.excel";

const TEMPLATE = path.join(process.cwd(), "assets", "daily-reports", "zp-dashboard-template.xlsx");

describe("prepareZpWorkbook", () => {
  it("faqat bitta list qoldiradi va oy nomini qo'yadi", async () => {
    const buf = await prepareZpWorkbook({
      templatePath: TEMPLATE,
      sheetName: "DEKABR_2026",
      kpiGroupNames: ["Guruh A", "Guruh B", "Guruh C", "Guruh D"]
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    expect(wb.worksheets).toHaveLength(1);
    expect(wb.worksheets[0]?.name).toBe("DEKABR_2026");
  });

  it("FARQ sarlavhasini tozalaydi", async () => {
    const buf = await prepareZpWorkbook({
      templatePath: TEMPLATE,
      sheetName: "DEKABR_2026",
      kpiGroupNames: ["A", "B", "C", "D"]
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.worksheets[0]!;
    let foundFarq = false;
    ws.getRow(3).eachCell({ includeEmpty: true }, (cell) => {
      if (String(cell.value ?? "").trim().toUpperCase() === "FARQ") foundFarq = true;
    });
    expect(foundFarq).toBe(false);
  });

  it("KPI guruh nomlarini 2-qatorga yozadi", async () => {
    const buf = await prepareZpWorkbook({
      templatePath: TEMPLATE,
      sheetName: "TEST_2026",
      kpiGroupNames: ["Alpha KPI", "Beta KPI", "Gamma KPI", "Delta KPI"]
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.worksheets[0]!;
    expect(String(ws.getCell("BA2").value)).toContain("Alpha");
    expect(String(ws.getCell("BG2").value)).toContain("Beta");
    expect(String(ws.getCell("BM2").value)).toContain("Gamma");
    expect(String(ws.getCell("BS2").value)).toContain("Delta");
  });
});
