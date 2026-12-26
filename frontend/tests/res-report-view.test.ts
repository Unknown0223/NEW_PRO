import { describe, expect, it } from "vitest";
import {
  EMPTY_EXPAND,
  buildAllExpanded,
  countVisibleDataCols,
  excelColLetter,
  filterAndAggregateResView,
  fmtResDay,
  fmtResInt,
  fmtResMoney,
  fmtResPct,
  isAllExpanded,
  type ResReportView
} from "../lib/payroll/res-report-types";

function makeView(): ResReportView {
  return {
    tenantName: "RES",
    timeZone: "Asia/Tashkent",
    year: 2026,
    month: 11,
    daysInMonth: 30,
    reportDateYmd: "2026-11-28",
    mainSheetName: "NOYABR_2026",
    planWorkDays: 25,
    elapsedWorkDays: 25,
    includeVacantSlots: true,
    kpiThreshold: 0.609,
    kpiCap: 1.2,
    branches: ["Andijon", "Navoiy"],
    regions: ["Vodiy", "Voha"],
    firstKpiLabels: ["K1", "K2"],
    layout: {
      kpiCount: 2,
      lastCol: 86,
      grid: { fix: "AM", road: "AN", nollash: "AO", kpi: ["AP", "AQ"], total: "AR", itog: "AS" },
      kpiBlocks: [
        { idx: 0, plan: "AU", ord: "AV", ret: "AW", fact: "AX", pct: "AY", bonusCol: "BN", gridCol: "AP" },
        { idx: 1, plan: "BA", ord: "BB", ret: "BC", fact: "BD", pct: "BE", bonusCol: "BO", gridCol: "AQ" }
      ],
      total: { plan: "BG", ord: "BH", ret: "BI", fact: "BJ", pct: "BK" },
      clients: { okb: "BM", akb: "BN" },
      payroll: { fix: "BP", road: "BQ", nollash: "BR", kpi: ["BS", "BT"], obshiy: "BU", dop: "BV", uchr: "BW", oylik: "BX" },
      cash: { kirim: "BZ", rasxod: "CA" },
      delivery: { total: "CC", days: "CD", name: "CE", fix: "CF", road: "CG", plan: "CH" },
      blocks: []
    },
    teams: [
      {
        key: "t1",
        region: "Vodiy",
        branch: "Andijon",
        label: "Andijon",
        kpiLabels: ["K1", "K2"],
        showSeparator: true,
        includePayrollLabelsInSep: false,
        agents: [
          {
            key: "a1", slotId: 1, userId: 1, code: "AG1", fullName: "Aliyev Vali", branch: "Andijon",
            isVacant: false, isDismissed: false, dailyAttendance: [1, 0], workedDays: 25,
            grid: { fix: 200, road: 100, nollash: 0, kpi: [50, 50], totalKpi: 0, itog: 400 },
            kpis: [
              { label: "K1", plan: 1000, ord: 1000, ret: 0, fact: 1000, pct: 1 },
              { label: "K2", plan: 500, ord: 250, ret: 50, fact: 200, pct: 0.4 }
            ],
            total: { plan: 1500, ord: 1250, ret: 50, fact: 1200, pct: 0.8 },
            okb: 20, akb: 10,
            payroll: { fix: 200, road: 100, nollash: null, kpi: [50, 0], obshiy: null, dopBonus: null, uchrBonus: null, oylik: 350 },
            kirim: 1000,
            delivery: { userId: 9, name: "DS Olim", workedDays: 25, fix: 100, road: 50, plan: 50, total: 200 }
          },
          {
            key: "a2", slotId: 2, userId: null, code: "AG2", fullName: "Vakant (S2)", branch: "Andijon",
            isVacant: true, isDismissed: false, dailyAttendance: [null, null], workedDays: 0,
            grid: { fix: 0, road: 0, nollash: 0, kpi: [0, 0], totalKpi: 0, itog: 0 },
            kpis: [
              { label: "K1", plan: 500, ord: 0, ret: 0, fact: 0, pct: 0 },
              { label: "K2", plan: 0, ord: 0, ret: 0, fact: 0, pct: 0 }
            ],
            total: { plan: 500, ord: 0, ret: 0, fact: 0, pct: 0 },
            okb: 5, akb: 0,
            payroll: { fix: 0, road: 0, nollash: null, kpi: [0, 0], obshiy: null, dopBonus: null, uchrBonus: null, oylik: 0 },
            kirim: 0, delivery: null
          }
        ],
        supervisor: {
          slotId: 10, userId: 10, code: "SV1", fullName: "Karimov SVR", branch: "Andijon",
          dailyAttendance: [1, 1], workedDays: 25,
          grid: { fix: 300, road: 100, nollash: 0, kpi: [0, 0], totalKpi: 0, itog: 400 },
          kpis: [
            { label: "K1", plan: 1500, ord: 1000, ret: 0, fact: 1000, pct: 1000 / 1500 },
            { label: "K2", plan: 500, ord: 250, ret: 50, fact: 200, pct: 0.4 }
          ],
          total: { plan: 2000, ord: 1250, ret: 50, fact: 1200, pct: 0.6 },
          okb: 25, akb: 10,
          payroll: { fix: 300, road: 100, nollash: null, kpi: [0, 0], obshiy: null, dopBonus: null, uchrBonus: null, oylik: 400 },
          kirim: 1000, rasxodPct: 0.95, deliveryTotal: 200
        },
        teamRasxod: 950
      },
      {
        key: "t2",
        region: "Voha",
        branch: "Navoiy",
        label: "Navoiy",
        kpiLabels: ["K1", "K2"],
        showSeparator: false,
        includePayrollLabelsInSep: false,
        agents: [
          {
            key: "a3", slotId: 3, userId: 3, code: "NV1", fullName: "Rustamov Bek", branch: "Navoiy",
            isVacant: false, isDismissed: false, dailyAttendance: [1], workedDays: 25,
            grid: { fix: 100, road: 0, nollash: 0, kpi: [0, 0], totalKpi: 0, itog: 100 },
            kpis: [
              { label: "K1", plan: 400, ord: 400, ret: 0, fact: 400, pct: 1 },
              { label: "K2", plan: 0, ord: 0, ret: 0, fact: 0, pct: 0 }
            ],
            total: { plan: 400, ord: 400, ret: 0, fact: 400, pct: 1 },
            okb: 10, akb: 4,
            payroll: { fix: 100, road: 0, nollash: null, kpi: [0, 0], obshiy: null, dopBonus: null, uchrBonus: null, oylik: 100 },
            kirim: 400, delivery: null
          }
        ],
        supervisor: {
          slotId: 20, userId: 20, code: "SV2", fullName: "Navoiy SVR", branch: "Navoiy",
          dailyAttendance: [1], workedDays: 25,
          grid: { fix: 200, road: 0, nollash: 0, kpi: [0, 0], totalKpi: 0, itog: 200 },
          kpis: [
            { label: "K1", plan: 400, ord: 400, ret: 0, fact: 400, pct: 1 },
            { label: "K2", plan: 0, ord: 0, ret: 0, fact: 0, pct: 0 }
          ],
          total: { plan: 400, ord: 400, ret: 0, fact: 400, pct: 1 },
          okb: 10, akb: 4,
          payroll: { fix: 200, road: 0, nollash: null, kpi: [0, 0], obshiy: null, dopBonus: null, uchrBonus: null, oylik: 200 },
          kirim: 400, rasxodPct: 0.75, deliveryTotal: 0
        },
        teamRasxod: 300
      }
    ],
    grand: {
      kpis: [
        { plan: 1900, ord: 1400, ret: 0, fact: 1400, pct: 1400 / 1900 },
        { plan: 500, ord: 250, ret: 50, fact: 200, pct: 0.4 }
      ],
      total: { plan: 2400, ord: 1650, ret: 50, fact: 1600, pct: 1600 / 2400 },
      okb: 35, akb: 14, payroll: 1050, kirim: 1400, rasxod: 1250, rasxodPct: 1250 / 1400, delivery: 200
    },
    summary: {} as ResReportView["summary"],
    generatedAtIso: "2026-11-28T09:00:00Z"
  };
}

describe("res-report web view helpers", () => {
  it("returns original grand totals unchanged when unfiltered", () => {
    const v = makeView();
    const res = filterAndAggregateResView(v, { branches: [], region: "", query: "", onlyVacant: false });
    expect(res.isFiltered).toBe(false);
    expect(res.grand).toBe(v.grand);
    expect(res.matchedAgents).toBe(3);
  });

  it("filters by region/branch, promotes separator on first visible team, and recomputes totals", () => {
    const v = makeView();
    const res = filterAndAggregateResView(v, { branches: [], region: "Voha", query: "", onlyVacant: false });
    expect(res.isFiltered).toBe(true);
    expect(res.teams).toHaveLength(1);
    expect(res.teams[0]!.branch).toBe("Navoiy");
    expect(res.teams[0]!.showSeparator).toBe(true); // promoted since now first!
    expect(res.teams[0]!.partialMatch).toBe(false);
    expect(res.grand.total.plan).toBe(400);
    expect(res.grand.payroll).toBe(300);
    expect(res.grand.rasxod).toBe(300);
    expect(res.grand.rasxodPct).toBeCloseTo(0.75, 5);
  });

  it("supports agent/expeditor search, vacant-only filter, and supervisor full-team match", () => {
    const v = makeView();
    const byExp = filterAndAggregateResView(v, { branches: [], region: "", query: "ds olim", onlyVacant: false });
    expect(byExp.teams).toHaveLength(1);
    expect(byExp.teams[0]!.partialMatch).toBe(true);
    expect(byExp.teams[0]!.agents.map((a) => a.code)).toEqual(["AG1"]);
    expect(byExp.grand.payroll).toBe(350);
    expect(byExp.grand.delivery).toBe(200);
    expect(byExp.grand.rasxod).toBe(550);

    const vac = filterAndAggregateResView(v, { branches: [], region: "", query: "", onlyVacant: true });
    expect(vac.matchedAgents).toBe(1);
    expect(vac.teams[0]!.agents[0]!.code).toBe("AG2");

    const bySvr = filterAndAggregateResView(v, { branches: [], region: "", query: "karimov", onlyVacant: false });
    expect(bySvr.teams[0]!.partialMatch).toBe(false);
    expect(bySvr.teams[0]!.agents).toHaveLength(2);
  });

  it("tracks dynamic expand/collapse column counts and formatters", () => {
    expect(isAllExpanded(EMPTY_EXPAND, 4)).toBe(false);
    expect(isAllExpanded(buildAllExpanded(4, true), 4)).toBe(true);
    const collapsed4 = countVisibleDataCols(EMPTY_EXPAND, 4, 30);
    const expanded4 = countVisibleDataCols(buildAllExpanded(4, true), 4, 30);
    expect(collapsed4.visible).toBe(17); // A:C(3) + AJ(1) + AL(1) + ITOG(1) + 4 PLAN + TOTAL(1) + OKB(1) + Uchr/OYLIK(2) + KIRIM/RASXOD(2) + DEL(1)
    expect(expanded4.visible).toBe(90); // 102 Excel cols - 11 spacers - 1 unused 31st day
    expect(excelColLetter(5)).toBe("E");
    expect(excelColLetter(102)).toBe("CX");
    expect(fmtResMoney(0)).toBe("—");
    expect(fmtResMoney(0, false)).toBe("0");
    expect(fmtResMoney(1234567)).toBe("1 234 567");
    expect(fmtResInt(430)).toBe("430");
    expect(fmtResPct(0.609)).toBe("61%");
    expect(fmtResDay(0)).toBe("0");
    expect(fmtResDay(null)).toBe("");
    expect(fmtResDay(1.5)).toBe("1.5");
  });
});
