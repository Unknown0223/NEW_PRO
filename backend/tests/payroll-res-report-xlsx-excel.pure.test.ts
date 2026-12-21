import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildResWorkbookBuffer } from "../src/modules/payroll/res-report/res-report.xlsx";
import type { ResReportData, ResTeamBlock } from "../src/modules/payroll/res-report/res-report.types";

function sampleData(): ResReportData {
  const att = new Array<number | null>(31).fill(null);
  att[0] = 1;
  att[1] = 0;
  const team: ResTeamBlock = {
    key: "and-1",
    region: "Vodiy",
    branch: "Andijon",
    label: "Andijon — SVR 1",
    kpiLabels: ["POMPI LIPUCHKA", "", "", ""],
    agents: [
      {
        slotId: 1,
        userId: 1,
        code: "PMAND002",
        fullName: "Vakant",
        branch: "Andijon",
        isVacant: true,
        isDismissed: false,
        dailyAttendance: att,
        workedDays: 1,
        grid: { fix: 2_000_000, road: 0, nollash: 0, kpi: [0, 0, 0, 0], totalKpi: 0 },
        kpiNames: ["POMPI LIPUCHKA", "", "", ""],
        kpiPlans: [10_000_000, 0, 0, 0],
        okb: 1,
        manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null },
        expeditor: null
      }
    ],
    supervisor: {
      slotId: 10,
      userId: 10,
      code: "PMAND001",
      fullName: "SVR",
      branch: "Andijon",
      dailyAttendance: att,
      workedDays: 1,
      grid: { fix: 3_000_000, road: 0, nollash: 0, kpi: [0, 0, 0, 0], totalKpi: 0 },
      manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null }
    }
  };
  return {
    tenantId: 1,
    tenantName: "RES Demo",
    tenantSlug: "res-demo",
    timeZone: "Asia/Tashkent",
    year: 2026,
    month: 11,
    mainSheetName: "NOYABR_2026",
    reportDateYmd: "2026-11-30",
    generatedAtIso: "2026-11-30T00:00:00.000Z",
    daysInMonth: 30,
    planWorkDays: 25,
    elapsedWorkDays: 25,
    branches: ["Andijon"],
    categories: [],
    priceTypes: [],
    teams: [team],
    salesRows: [],
    debtRows: [],
    matrixBranches: ["Andijon"],
    kpiMatrix: [],
    programPayments: [],
    cashDeskPayments: [],
    planBlocks: [],
    cashPaymentLabel: "Naxt"
  };
}

describe("RES xlsx Microsoft Excel compatibility", () => {
  it("writes containsText rules with operator and text so Excel does not drop sheet1", async () => {
    const buf = await buildResWorkbookBuffer(sampleData());
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const rules = [...xml.matchAll(/<cfRule\b[^>]*>/g)].map((m) => m[0]);
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      if (!rule.includes('type="containsText"')) continue;
      expect(rule).toMatch(/\boperator="/);
      expect(rule).toMatch(/\btext="/);
    }
    const sheetPr = xml.match(/<sheetPr>[\s\S]*?<\/sheetPr>/)?.[0] ?? "";
    const outlineAt = sheetPr.indexOf("<outlinePr");
    const pageAt = sheetPr.indexOf("<pageSetUpPr");
    expect(outlineAt).toBeGreaterThan(-1);
    expect(pageAt).toBeGreaterThan(outlineAt);
    expect(xml).toMatch(/SEARCH\((?:&quot;|")Vakant(?:&quot;|"),B5\)/);
    expect(xml).toMatch(/SEARCH\((?:&quot;|")ишдан бушади(?:&quot;|"),B5\)/);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.getWorksheet("NOYABR_2026")!.getCell("A5").value).toBe("PMAND002");
  });
});
