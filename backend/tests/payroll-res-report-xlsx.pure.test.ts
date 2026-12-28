import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  buildPlanBlocks,
  computeResSummary,
  markFirstActiveClientOrders,
  matchResPayrollItemIds,
  resolveKpiCount,
  sameTeamKpiLabels
} from "../src/modules/payroll/res-report/res-report.data.helpers";
import { buildMainLayout } from "../src/modules/payroll/res-report/res-report.sheet-main.blocks";
import { buildResTeams } from "../src/modules/payroll/res-report/res-report.teams";
import type { ResReportData, ResTeamBlock } from "../src/modules/payroll/res-report/res-report.types";
import { buildResWorkbookBuffer } from "../src/modules/payroll/res-report/res-report.xlsx";

function makeSampleData(): ResReportData {
  const att20 = new Array<number | null>(31).fill(null);
  for (let i = 0; i < 20; i++) att20[i] = 1;
  att20[20] = 0; // absent day -> highlighted red

  const teams: ResTeamBlock[] = [
    {
      key: "and-1", region: "Vodiy", branch: "Andijon", label: "Andijon — SVR 1",
      kpiLabels: ["Помпи ЛП (kPl-1)", "ЖС- (kPl-2)", "", ""],
      agents: [
        {
          slotId: 1, userId: 1, code: "PMAND002", fullName: "Jo'rayeva Zulayxo", branch: "Andijon",
          isVacant: false, isDismissed: false, dailyAttendance: att20, workedDays: 20,
          grid: { fix: 2_000_000, road: 1_000_000, nollash: 600_000, kpi: [2_000_000, 1_500_000, 0, 0], totalKpi: 0 },
          kpiNames: ["Помпи ЛП (kPl-1)", "ЖС- (kPl-2)", "", ""],
          kpiPlans: [20_000_000, 10_000_000, 0, 0], okb: 120,
          manual: { nollash: 300_000, obshiy: null, dopBonus: 200_000, uchrBonus: 50_000 },
          expeditor: { userId: 50, name: "ДС Сотволдиев", workedDays: 20, fix: 2_500_000, road: 2_000_000, plan: 1_500_000 }
        },
        {
          slotId: 2, userId: null, code: "PMAND003", fullName: "Vakant", branch: "Andijon",
          isVacant: true, isDismissed: false, dailyAttendance: new Array(31).fill(null), workedDays: 0,
          grid: { fix: 0, road: 0, nollash: 0, kpi: [0, 0, 0, 0], totalKpi: 0 },
          kpiNames: ["Помпи ЛП (kPl-1)", "ЖС- (kPl-2)", "", ""],
          kpiPlans: [5_000_000, 0, 0, 0], okb: 0,
          manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null },
          expeditor: null
        }
      ],
      supervisor: {
        slotId: 10, userId: 10, code: "PMAND001", fullName: "Yo'ldasheva Yulduz", branch: "Andijon",
        dailyAttendance: att20, workedDays: 20,
        grid: { fix: 3_000_000, road: 2_000_000, nollash: 1_000_000, kpi: [2_500_000, 2_000_000, 0, 0], totalKpi: 0 },
        manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null }
      }
    },
    {
      key: "farg-1", region: "Vodiy", branch: "Farg'ona", label: "Farg'ona — SVR 1",
      kpiLabels: ["Ливиал (kPl-1)", "", "", ""],
      agents: [
        {
          slotId: 3, userId: 3, code: "PMFRG001", fullName: "Karimova Dilnoza (ишдан бушади)", branch: "Farg'ona",
          isVacant: false, isDismissed: true, dailyAttendance: att20, workedDays: 20,
          grid: { fix: 2_000_000, road: 1_000_000, nollash: 0, kpi: [2_000_000, 0, 0, 0], totalKpi: 0 },
          kpiNames: ["Ливиал (kPl-1)", "", "", ""],
          kpiPlans: [10_000_000, 0, 0, 0], okb: 80,
          manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null },
          expeditor: null
        }
      ],
      supervisor: {
        slotId: 11, userId: 11, code: "PMFRG000", fullName: "Svr Farg'ona", branch: "Farg'ona",
        dailyAttendance: att20, workedDays: 20,
        grid: { fix: 3_000_000, road: 2_000_000, nollash: 0, kpi: [2_000_000, 0, 0, 0], totalKpi: 0 },
        manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null }
      }
    },
    {
      key: "nav-1", region: "Voha", branch: "Navoiy", label: "Navoiy — SVR 1",
      kpiLabels: ["Ливиал (kPl-1)", "", "", ""],
      agents: [
        {
          slotId: 4, userId: 4, code: "PMNAV001", fullName: "Navoiy Agent", branch: "Navoiy",
          isVacant: false, isDismissed: false, dailyAttendance: att20, workedDays: 20,
          grid: { fix: 2_000_000, road: 1_000_000, nollash: 0, kpi: [2_000_000, 0, 0, 0], totalKpi: 0 },
          kpiNames: ["Ливиал (kPl-1)", "", "", ""],
          kpiPlans: [10_000_000, 0, 0, 0], okb: 40,
          manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null },
          expeditor: null
        }
      ],
      supervisor: {
        slotId: 12, userId: 12, code: "PMNAV000", fullName: "Svr Navoiy", branch: "Navoiy",
        dailyAttendance: att20, workedDays: 20,
        grid: { fix: 3_000_000, road: 2_000_000, nollash: 0, kpi: [2_000_000, 0, 0, 0], totalKpi: 0 },
        manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null }
      }
    }
  ];

  const salesRows: ResReportData["salesRows"] = [
    { branch: "Andijon", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "CL-1", agentCode: "PMAND002", category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 22_000_000, kpiGroup: "Помпи ЛП (kPl-1)", isFirstActiveClientOrder: false },
    { branch: "Andijon", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "CL-1", agentCode: "PMAND002", category: "JENSKIY", productCode: "G-02", priceType: "Консигнация", amount: 5_000_000, kpiGroup: "ЖС- (kPl-2)", isFirstActiveClientOrder: false },
    { branch: "Andijon", dateYmd: "2026-11-20", orderType: "Возврат с полки", clientCode: "CL-1", agentCode: "PMAND002", category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 1_000_000, kpiGroup: "Помпи ЛП (kPl-1)", isFirstActiveClientOrder: false },
    { branch: "Andijon", dateYmd: "2026-11-20", orderType: "Возврат с полки по заказу", clientCode: "CL-2", agentCode: "PMAND002", category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 1_000_000, kpiGroup: "Помпи ЛП (kPl-1)", isFirstActiveClientOrder: false },
    { branch: "Andijon", dateYmd: "2026-11-19", orderType: "Заказ", clientCode: "CL-3", agentCode: "PMAND002", category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 500_000, kpiGroup: "", isFirstActiveClientOrder: false },
    { branch: "Farg'ona", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "CL-9", agentCode: "PMFRG001", category: "LIPUCHKA", productCode: "G-03", priceType: "Naxt", amount: 15_000_000, kpiGroup: "Ливиал (kPl-1)", isFirstActiveClientOrder: false }
  ];
  markFirstActiveClientOrders(salesRows);

  return {
    tenantId: 1, tenantName: "RES Demo", tenantSlug: "res-demo", timeZone: "Asia/Tashkent",
    year: 2026, month: 11, daysInMonth: 30, reportDateYmd: "2026-11-20", mainSheetName: "NOYABR_2026",
    planWorkDays: 25, elapsedWorkDays: 17,
    branches: ["Andijon", "Farg'ona", "Navoiy"],
    categories: ["JENSKIY", "LIPUCHKA"],
    priceTypes: ["Naxt", "Консигнация"],
    teams,
    salesRows,
    debtRows: [
      { agentCode: "PMAND002", balance: -9_500_000, branch: "Andijon" },
      { agentCode: "PMFRG001", balance: -3_200_000, branch: "Farg'ona" }
    ],
    matrixBranches: ["Andijon", "Farg'ona", "Navoiy"],
    kpiMatrix: [
      { productCode: "G-01", productName: "Pompi LP", groupName: "LIPUCHKA", kpiByBranch: { Andijon: "Помпи ЛП (kPl-1)" } }
    ],
    programPayments: [
      { branch: "Andijon", agentCode: "PMAND002", amount: 10_000_000, dateYmd: "2026-11-20" },
      { branch: "Farg'ona", agentCode: "PMFRG001", amount: 4_000_000, dateYmd: "2026-11-20" }
    ],
    cashDeskPayments: [
      { paymentType: "Naxt", branch: "Andijon", dateYmd: "2026-11-20", amount: 9_000_000 },
      { paymentType: "Naxt", branch: "Farg'ona", dateYmd: "2026-11-20", amount: 4_000_000 }
    ],
    planBlocks: buildPlanBlocks(teams),
    cashPaymentLabel: "Naxt",
    generatedAtIso: "2026-11-21T03:30:00Z"
  };
}

describe("res-report ExcelJS workbook generation", () => {
  it("auto-sizes dynamic KPI blocks (2, 4, 6) and registers Excel defined names for every block", async () => {
    const l2 = buildMainLayout(2);
    const l4 = buildMainLayout(4);
    const l6 = buildMainLayout(6);
    expect(l4.lastCol).toBe(102); // Exact original NOYABR_2026 A:CX parity when kpiCount=4
    expect(l4.kpiBlocks.map((k) => k.plan)).toEqual(["AW", "BC", "BI", "BO"]);
    expect(l4.total.plan).toBe("BU");
    expect(l4.payroll.oylik).toBe("CN");
    expect(l4.cash.kirim).toBe("CP");
    expect(l4.delivery.plan).toBe("CX");
    // Each KPI adds 1 grid + 6 block + 1 payroll bonus = 8 columns
    expect(l2.lastCol).toBe(102 - 16);
    expect(l6.lastCol).toBe(102 + 16);

    // 6-KPI workbook generation (1 sheet + 6 sheets)
    const base = makeSampleData();
    const k6Names = ["K1", "K2", "K3", "K4", "K5", "K6"];
    const k6Team: ResTeamBlock = {
      ...base.teams[0]!,
      kpiLabels: k6Names,
      agents: [{
        ...base.teams[0]!.agents[0]!,
        kpiNames: k6Names,
        kpiPlans: [10e6, 10e6, 10e6, 10e6, 10e6, 10e6],
        grid: { fix: 2e6, road: 1e6, nollash: 0, kpi: [1e6, 1e6, 1e6, 1e6, 1e6, 1e6], totalKpi: 0 }
      }],
      supervisor: { ...base.teams[0]!.supervisor, grid: { fix: 3e6, road: 2e6, nollash: 0, kpi: [0, 0, 0, 0, 0, 0], totalKpi: 0 } }
    };
    const sales6: ResReportData["salesRows"] = k6Names.map((k) => ({
      branch: "Andijon", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "C1", agentCode: "PMAND002",
      category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 10e6, kpiGroup: k, isFirstActiveClientOrder: false
    }));
    markFirstActiveClientOrders(sales6);
    const d6: ResReportData = { ...base, teams: [k6Team], salesRows: sales6, planBlocks: buildPlanBlocks([k6Team]) };
    expect(resolveKpiCount(d6.teams)).toBe(6);

    const buf6 = await buildResWorkbookBuffer(d6);
    const zip6 = await JSZip.loadAsync(buf6);
    const wbXml6 = await zip6.file("xl/workbook.xml")!.async("string");
    expect(wbXml6).toContain('name="RES_BLK_KPI"');
    expect(wbXml6).toContain('name="RES_BLK_KPI_6"');
    expect(wbXml6).toContain('name="RES_BLK_KIRIM"');
    expect(wbXml6).toContain('name="RES_BLK_PAYROLL"');
    expect(wbXml6).toContain('name="RES_BLK_DELIVERY"');
    const wb6 = new ExcelJS.Workbook();
    await wb6.xlsx.load(buf6 as unknown as ExcelJS.Buffer);
    const m6 = wb6.getWorksheet("NOYABR_2026")!;
    expect(m6.getCell(`${l6.kpiBlocks[5]!.plan}5`).value).toBe(10e6);
    expect((m6.getCell(`${l6.total.plan}5`).value as ExcelJS.CellFormulaValue).result).toBe(60e6);
    expect((m6.getCell(`${l6.kpiBlocks[5]!.bonusCol}5`).value as ExcelJS.CellFormulaValue).result).toBe(1e6);

    // 6-sheet mode with 6 KPIs expands PLAN sheet to column J (D..I + J total)
    const buf6Full = await buildResWorkbookBuffer(d6, { includeHelperSheets: true });
    const wb6Full = new ExcelJS.Workbook();
    await wb6Full.xlsx.load(buf6Full as unknown as ExcelJS.Buffer);
    const plan6 = wb6Full.getWorksheet("PLAN")!;
    expect((plan6.getCell("J1").value as ExcelJS.CellFormulaValue).result).toBe(60e6);
  });

  it("defaults to a single self-contained sheet shrunk to active KPI count (2) with live internal formulas", async () => {
    const data = makeSampleData();
    const L = buildMainLayout(2); // makeSampleData has 2 non-empty KPIs -> shrinks from 4 to 2!
    const buf = await buildResWorkbookBuffer(data);
    const zip = await JSZip.loadAsync(buf);
    const sheetFiles = Object.keys(zip.files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
    expect(sheetFiles).toHaveLength(1);
    const xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(xml).not.toContain("SAVDO_PLAN");
    expect(xml).not.toContain("PLAN!");
    expect(xml).not.toContain("KIRIM SUMMALARI");
    expect(xml).not.toContain("#REF!");
    expect(xml).not.toContain("#NUM!");

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["NOYABR_2026"]);
    const main = wb.getWorksheet("NOYABR_2026")!;
    expect(main.getCell("B1").value).toBe(17);
    expect(main.getCell(`${L.kpiBlocks[0]!.plan}5`).value).toBe(20_000_000);
    expect(main.getCell(`${L.kpiBlocks[0]!.ord}5`).value).toBe(22_000_000);
    expect(main.getCell(`${L.kpiBlocks[0]!.ret}5`).value).toBe(2_000_000);
    expect(main.getCell(`${L.clients.akb}5`).value).toBe(2);
    expect(main.getCell(`${L.cash.kirim}5`).value).toBe(10_000_000);
    expect((main.getCell(`${L.kpiBlocks[0]!.fact}5`).value as ExcelJS.CellFormulaValue).formula).toBe(`${L.kpiBlocks[0]!.ord}5-${L.kpiBlocks[0]!.ret}5`);
    expect((main.getCell(`${L.kpiBlocks[0]!.fact}5`).value as ExcelJS.CellFormulaValue).result).toBe(20_000_000);
    expect((main.getCell(`${L.kpiBlocks[0]!.bonusCol}5`).value as ExcelJS.CellFormulaValue).result).toBe(2_000_000);
    expect((main.getCell(`${L.payroll.oylik}5`).value as ExcelJS.CellFormulaValue).result).toBe(4_950_000);
    expect((main.getCell(`${L.total.plan}1`).value as ExcelJS.CellFormulaValue).result).toBe(55_000_000);
  });

  it("generates exact 6-sheet workbook when includeHelperSheets=true (4 KPIs -> exact A:CX parity)", async () => {
    const data = makeSampleData();
    // Give team 1 a 4th KPI label so kpiCount = 4 (tests exact original A:CX parity)
    data.teams[0]!.kpiLabels = ["Помпи ЛП (kPl-1)", "ЖС- (kPl-2)", "", "KPI-4"];
    data.teams[0]!.agents[0]!.kpiNames = ["Помпи ЛП (kPl-1)", "ЖС- (kPl-2)", "", "KPI-4"];
    data.planBlocks = buildPlanBlocks(data.teams);
    const buf = await buildResWorkbookBuffer(data, { includeHelperSheets: true });
    expect(buf.byteLength).toBeGreaterThan(5000);

    // 1. Inspect raw ZIP/XML
    const zip = await JSZip.loadAsync(buf);
    const wbXml = await zip.file("xl/workbook.xml")!.async("string");
    expect(wbXml).toContain('fullCalcOnLoad="1"');

    const sheetFiles = Object.keys(zip.files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
    expect(sheetFiles).toHaveLength(6);
    for (const sf of sheetFiles) {
      const xml = await zip.file(sf)!.async("string");
      expect(xml).not.toContain("#REF!");
      expect(xml).not.toContain("#NUM!");
      expect(xml).not.toContain("#N/A");
      expect(xml).not.toContain("#VALUE!");
      expect(xml).not.toContain("#NAME?");
      expect(xml).not.toContain("XLOOKUP");
      expect(xml).not.toContain("_xlfn.DAYS");
      expect(xml).not.toContain("FREQUENCY(");
    }

    // 2. Reload via ExcelJS
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "NOYABR_2026",
      "SAVDO",
      "KASSA",
      "SAVDO_PLAN",
      "KIRIM SUMMALARI ",
      "PLAN"
    ]);

    const main = wb.getWorksheet("NOYABR_2026")!;
    expect(main.views[0]).toMatchObject({ state: "frozen", xSplit: 3, ySplit: 3 });
    expect(main.properties.tabColor?.argb).toBe("FF0070C0");
    expect(main.getColumn("E").hidden).toBe(true);
    expect(main.getColumn("E").outlineLevel).toBe(1);
    expect(main.getColumn("AM").hidden).toBe(true);
    expect(main.getColumn("CB").hidden).toBe(true);
    expect(main.getColumn("CD").hidden).toBe(true);
    expect(main.getColumn("CN").hidden).toBeFalsy();
    expect(main.getColumn("CT").hidden).toBe(true);

    // Team 1: R4 sep, R5 PMAND002, R6 Vakant, R7 SVR Andijon
    // Team 2 (different KPI): R8 sep, R9 PMFRG001, R10 SVR Farg'ona
    // Team 3 (same KPI as team 2 -> no sep): R11 PMNAV001, R12 SVR Navoiy
    expect(main.getCell("A5").value).toBe("PMAND002");
    expect(main.getCell("AL5").value).toBe("ТП");
    expect(main.getCell("AL7").value).toBe("СВР");
    expect(main.getCell("AL10").value).toBe("СВР");
    expect(main.getCell("AL12").value).toBe("СВР");

    // Row 1 totals must include ALL 3 supervisor rows (7, 10, 12)
    const aw1 = main.getCell("AW1").value as ExcelJS.CellFormulaValue;
    expect(aw1.formula).toBe("AW7+AW10+AW12");
    expect(aw1.result).toBe(45_000_000);
    const ca1 = main.getCell("CA1").value as ExcelJS.CellFormulaValue;
    expect(ca1.formula).toBe("CA7+CA10+CA12");
    expect(ca1.result).toBe(240);

    // PMAND002 KPI 1: 22M order - (1M return + 1M return_by_order) = 20M fact (100%) -> 2M bonus
    const ay5 = main.getCell("AY5").value as ExcelJS.CellFormulaValue;
    expect(ay5.formula).toContain('"Возврат*"');
    expect(ay5.result).toBe(2_000_000);
    expect((main.getCell("AZ5").value as ExcelJS.CellFormulaValue).result).toBe(20_000_000);
    expect((main.getCell("CG5").value as ExcelJS.CellFormulaValue).result).toBe(2_000_000);

    // PMAND002 KPI 2: 5M / 10M = 50% < 60.9% -> 0 bonus (check raw XML <v>0</v>; ExcelJS load drops 0 to undefined)
    const sheet1Xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet1Xml).toMatch(/<c r="CH5"[^>]*>.*<v>0<\/v><\/c>/);
    expect((main.getCell("CH5").value as ExcelJS.CellFormulaValue).result ?? 0).toBe(0);

    // Empty KPI 3 slot must NOT match blank-KPI 500k row -> 0
    const bj5 = main.getCell("BJ5").value as ExcelJS.CellFormulaValue;
    expect(bj5.formula).toContain('BH5=""');
    expect(sheet1Xml).toMatch(/<c r="BJ5"[^>]*>.*<v>0<\/v><\/c>/);
    expect(bj5.result ?? 0).toBe(0);

    // PMAND002 AKB: CL-1 ordered twice + CL-3 ordered once (CL-2 was return only) -> 2
    const cb5 = main.getCell("CB5").value as ExcelJS.CellFormulaValue;
    expect(cb5.formula).toContain("SUMIFS(SAVDO_PLAN!$K$2:$K$7");
    expect(cb5.result).toBe(2);

    // PMFRG001 KPI 1: 15M / 10M = 150% -> capped at 120% * 2M = 2.4M
    expect((main.getCell("CG9").value as ExcelJS.CellFormulaValue).result).toBe(2_400_000);

    // PMAND002 payroll: fix 2M*20/25=1.6M + road 0.8M + nollash 0.3M + kpi1 2M + dop 0.2M + uchr 0.05M = 4.95M
    expect((main.getCell("CN5").value as ExcelJS.CellFormulaValue).result).toBe(4_950_000);
    // Expeditor: (2.5+2+1.5)M * 20/25 = 4.8M
    expect((main.getCell("CS5").value as ExcelJS.CellFormulaValue).result).toBe(4_800_000);
    // Team 1 RASXOD merged CQ5:CQ6 = SUM(CN5:CN7,CS7)
    expect((main.getCell("CQ5").value as ExcelJS.CellFormulaValue).formula).toBe("SUM(CN5:CN7,CS7)");

    // Real Excel Date cells (not text!)
    const savdo = wb.getWorksheet("SAVDO")!;
    expect(savdo.getCell("B1").value).toBeInstanceOf(Date);
    expect((savdo.getCell("F8").value as ExcelJS.CellFormulaValue).formula).toBe("SUM(F5:F7)"); // TOTAL sums all 3 branches
    expect((savdo.getCell("F5").value as ExcelJS.CellFormulaValue).result).toBe(27_000_000); // Andijon 2026-11-20

    const kassa = wb.getWorksheet("KASSA")!;
    expect(kassa.getCell("A2").value).toBeInstanceOf(Date);
    // Farg'ona row 5 uses dynamic $B5 (NOT hardcoded "FARGONA")
    expect((kassa.getCell("C5").value as ExcelJS.CellFormulaValue).formula).toContain("$B5");
    expect((kassa.getCell("F4").value as ExcelJS.CellFormulaValue).result).toBe(-1_000_000); // 9M cash - 10M program
    expect((kassa.getCell("G4").value as ExcelJS.CellFormulaValue).result).toBe(9_500_000);

    const sp = wb.getWorksheet("SAVDO_PLAN")!;
    expect(sp.getCell("B2").value).toBeInstanceOf(Date);
    expect(sp.getColumn("K").hidden).toBe(true);
    expect(sp.getCell("N3").value).toBe("Andijon");

    const kirim = wb.getWorksheet("KIRIM SUMMALARI ")!;
    expect(kirim.getCell("G2").value).toBeInstanceOf(Date);
    // KIRIM SUMMALARI !O2 DATE(...) formula caches numeric serial (46346 = 2026-11-20), never string/error
    const sheet5Xml = await zip.file("xl/worksheets/sheet5.xml")!.async("string");
    expect(sheet5Xml).toMatch(/<c r="O2" s="\d+"><f>DATE\(K2,MATCH\(L2,.*<v>46346<\/v><\/c>/);

    const plan = wb.getWorksheet("PLAN")!;
    // All KPIs: PMAND002 (20M+10M) + Vakant (5M) + PMFRG001 (10M) + PMNAV001 (10M) = 55M
    expect((plan.getCell("H1").value as ExcelJS.CellFormulaValue).result).toBe(55_000_000);
    expect((main.getCell("BU1").value as ExcelJS.CellFormulaValue).result).toBe(55_000_000);
  });

  it("handles empty tenant dataset gracefully without broken formulas", async () => {
    const empty: ResReportData = {
      ...makeSampleData(),
      mainSheetName: "DEKABR_2026",
      year: 2026, month: 12, daysInMonth: 31, reportDateYmd: "2026-12-16",
      planWorkDays: 27, elapsedWorkDays: 0,
      branches: [], teams: [], salesRows: [], debtRows: [],
      kpiMatrix: [], programPayments: [], cashDeskPayments: [], planBlocks: []
    };
    const buf = await buildResWorkbookBuffer(empty);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((w) => w.name)[0]).toBe("DEKABR_2026");
    const main = wb.getWorksheet("DEKABR_2026")!;
    const L1 = buildMainLayout(1);
    expect((main.getCell(`${L1.kpiBlocks[0]!.plan}1`).value as ExcelJS.CellFormulaValue).formula).toBe("0");
    expect(main.getCell(`${L1.payroll.oylik}1`).value).toBe(0);
  });

  it("keeps two teams in the same branch separate (Namangan 1 vs Namangan 2) with all SVRs in row 1", async () => {
    const base = makeSampleData();
    const L1 = buildMainLayout(1);
    const nam1: ResTeamBlock = {
      key: "nam-1", region: "Vodiy", branch: "Namangan", label: "Namangan 1",
      kpiLabels: ["Помпи ЛП (kPl-1)"],
      agents: [{ ...base.teams[0]!.agents[0]!, code: "PMNAM001", fullName: "Nam1 Ag", branch: "Namangan", kpiNames: ["Помпи ЛП (kPl-1)"], kpiPlans: [10_000_000], expeditor: null }],
      supervisor: { ...base.teams[0]!.supervisor, code: "PMNAM000", fullName: "Nam1 SVR", branch: "Namangan" }
    };
    const nam2: ResTeamBlock = {
      key: "nam-2", region: "Vodiy", branch: "Namangan", label: "Namangan 2",
      kpiLabels: ["Ливиал (kPl-1)"],
      agents: [{ ...base.teams[0]!.agents[0]!, code: "LVNAM001", fullName: "Nam2 Ag", branch: "Namangan", kpiNames: ["Ливиал (kPl-1)"], kpiPlans: [12_000_000], expeditor: null }],
      supervisor: { ...base.teams[0]!.supervisor, code: "LVNAM000", fullName: "Nam2 SVR", branch: "Namangan" }
    };
    const salesRows: ResReportData["salesRows"] = [
      { branch: "Namangan", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "C1", agentCode: "PMNAM001", category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 8_000_000, kpiGroup: "Помпи ЛП (kPl-1)", isFirstActiveClientOrder: false },
      { branch: "Namangan", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "C1", agentCode: "LVNAM001", category: "LIPUCHKA", productCode: "G-01", priceType: "Naxt", amount: 9_000_000, kpiGroup: "Ливиал (kPl-1)", isFirstActiveClientOrder: false }
    ];
    markFirstActiveClientOrders(salesRows);
    const data: ResReportData = { ...base, branches: ["Namangan"], teams: [nam1, nam2], salesRows, planBlocks: buildPlanBlocks([nam1, nam2]) };
    const buf = await buildResWorkbookBuffer(data);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    const main = wb.getWorksheet("NOYABR_2026")!;
    // R4 sep, R5 PMNAM001, R6 Nam1 SVR, R7 sep (diff KPI!), R8 LVNAM001, R9 Nam2 SVR
    expect((main.getCell(`${L1.kpiBlocks[0]!.fact}5`).value as ExcelJS.CellFormulaValue).result).toBe(8_000_000);
    expect((main.getCell(`${L1.kpiBlocks[0]!.fact}8`).value as ExcelJS.CellFormulaValue).result).toBe(9_000_000);
    expect((main.getCell(`${L1.kpiBlocks[0]!.plan}1`).value as ExcelJS.CellFormulaValue).formula).toBe(`${L1.kpiBlocks[0]!.plan}6+${L1.kpiBlocks[0]!.plan}9`);
    expect((main.getCell(`${L1.kpiBlocks[0]!.plan}1`).value as ExcelJS.CellFormulaValue).result).toBe(22_000_000);
  });

  it("enforces strict active-only filtering and >4 dynamic KPIs in buildResTeams and data helpers", () => {
    const matched = matchResPayrollItemIds([
      { id: 11, name: "KPI 1", code: null },
      { id: 15, name: "KPI 5", code: null },
      { id: 16, name: "Bonus", code: "kpi-6" }
    ]);
    expect(matched.kpi1).toBe(11);
    expect(matched.kpiByIndex.get(4)).toBe(15);
    expect(matched.kpiByIndex.get(5)).toBe(16);
    expect(sameTeamKpiLabels([{ kpiNames: ["K1", "K2", ""] }] as never, [{ kpiNames: ["K1", "K2"] }] as never)).toBe(true);
    expect(resolveKpiCount([])).toBe(1);

    const groupNameById = new Map([[1, "G1"], [2, "G2"], [3, "G3"], [4, "G4"], [5, "G5"]]);
    const users = [
      { id: 1, is_active: true, role: "supervisor", first_name: "Svr", last_name: "Act", branch: "Andijon", code: "SV1", dismissed_at: null, supervisor_user_id: null },
      { id: 2, is_active: true, role: "agent", first_name: "Ag", last_name: "Act", branch: "Andijon", code: "AG1", dismissed_at: null, supervisor_user_id: 1 },
      { id: 3, is_active: false, role: "agent", first_name: "Ag", last_name: "Off", branch: "Andijon", code: "AG_OFF", dismissed_at: new Date("2026-11-15"), supervisor_user_id: 1 },
      { id: 4, is_active: false, role: "expeditor", first_name: "Exp", last_name: "Off", branch: "Andijon", code: "EX_OFF", dismissed_at: null, supervisor_user_id: null },
      { id: 5, is_active: true, role: "expeditor", first_name: "Exp", last_name: "Act", branch: "Andijon", code: "EX_ACT", dismissed_at: null, supervisor_user_id: null }
    ];
    const slots = [
      { id: 10, slot_type: "supervisor", is_active: true, branch_code: "Andijon", slot_code: "SV1", label: null, supervisee_agent_slot_ids: [11, 12, 13], supervisor_user_id: null },
      { id: 11, slot_type: "agent", is_active: true, branch_code: "Andijon", slot_code: "AG1", label: "S1", supervisee_agent_slot_ids: [], supervisor_user_id: 1 },
      { id: 12, slot_type: "agent", is_active: false, branch_code: "Andijon", slot_code: "AG_OFF_SLOT", label: "Off", supervisee_agent_slot_ids: [], supervisor_user_id: 1 },
      { id: 13, slot_type: "agent", is_active: true, branch_code: "Andijon", slot_code: "AG_VAC", label: "Vac", supervisee_agent_slot_ids: [], supervisor_user_id: 1 }
    ];
    const teams = buildResTeams({
      bundle: {
        users, slots, payrollItems: [{ id: 101, name: "KPI 5", code: null }],
        roleConfigs: [{ role: "agent", base_amount: 100, item_amounts: { "101": 55 }, kpi_group_amounts: {} }],
        empConfigs: [], gridSnaps: [], payrollRecords: [],
        plans: [{ id: 1, kpi_group_id: 5, targets: [{ user_id: 2, work_slot_id: 11, cost: 500 }] }],
        clientAssigns: [{ agent_id: 2, expeditor_user_id: 4 }, { agent_id: 2, expeditor_user_id: 5 }],
        okbRows: []
      },
      year: 2026, month: 11, includeVacant: true,
      range: { from: new Date("2026-11-01"), to: new Date("2026-12-01") },
      userById: new Map(users.map((u) => [u.id, u])),
      slotById: new Map(slots.map((s) => [s.id, s])),
      holderBySlot: new Map([[10, 1], [11, 2], [12, 3], [13, 3]]),
      slotByUser: new Map([[1, 10], [2, 11], [3, 12]]),
      whToBranch: new Map(), groupNameById,
      groupsForAgent: (uid: number | null) => (uid === 2 ? [1, 2, 3, 4, 5, 99] : []),
      relevantUsers: users, attendanceMap: new Map(), regionLookup: new Map(),
      canonBranch: (b: string | null) => b ?? "Andijon",
      codeOfUser: (u: { code: string | null } | undefined, sc: string | null) => u?.code ?? sc ?? ""
    } as never);
    expect(teams).toHaveLength(1);
    expect(teams[0]!.agents).toHaveLength(2); // inactive slot 12 excluded
    const ag1 = teams[0]!.agents.find((a) => a.code === "AG1")!;
    const agVac = teams[0]!.agents.find((a) => a.slotId === 13)!;
    expect(ag1.kpiNames).toEqual(["G1", "G2", "G3", "G4", "G5"]); // inactive 99 dropped, >4 kept
    expect(ag1.kpiPlans[4]).toBe(500);
    expect(ag1.grid.kpi[4]).toBe(55);
    expect(ag1.expeditor?.userId).toBe(5); // inactive expeditor 4 skipped
    expect(agVac.isVacant).toBe(true);
    expect(agVac.userId).toBeNull();

    const base = makeSampleData();
    const s2 = computeResSummary(base);
    expect(s2.totalPlan).toBe(55_000_000);
    const k6 = ["K1", "K2", "K3", "K4", "K5", "K6"];
    const t6: ResTeamBlock = {
      ...base.teams[0]!, kpiLabels: k6,
      agents: [{ ...base.teams[0]!.agents[0]!, kpiNames: k6, kpiPlans: [10, 10, 10, 10, 10, 10], grid: { fix: 0, road: 0, nollash: 0, kpi: [1, 1, 1, 1, 1, 1], totalKpi: 0 }, manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null }, expeditor: null }],
      supervisor: { ...base.teams[0]!.supervisor, grid: { fix: 0, road: 0, nollash: 0, kpi: [1, 1, 1, 1, 1, 1], totalKpi: 0 }, manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null } }
    };
    const sales6 = k6.map((k) => ({ branch: "Andijon", dateYmd: "2026-11-20", orderType: "Заказ", clientCode: "C1", agentCode: "PMAND002", category: "X", productCode: "P", priceType: "Naxt", amount: 10, kpiGroup: k, isFirstActiveClientOrder: false }));
    const s6 = computeResSummary({ ...base, teams: [t6], salesRows: sales6, planBlocks: buildPlanBlocks([t6]) });
    expect(s6.totalPlan).toBe(60);
    expect(s6.totalFact).toBe(60);
    expect(s6.totalPayroll).toBe(12);
  });
});
