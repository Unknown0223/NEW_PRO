import { describe, expect, it } from "vitest";
import { matchRule } from "../src/modules/access/route-permission-guard";
import {
  buildBranchRegionLookup,
  buildPlanBlocks,
  computeResKpiBonus,
  computeResSummary,
  detectCashPaymentLabel,
  markFirstActiveClientOrders,
  matchResPayrollItemIds,
  resolveRegionForBranch,
  resolveRowKpiGroup
} from "../src/modules/payroll/res-report/res-report.data.helpers";
import {
  fallbackResProductGroupIds,
  fallbackResSalaryGrid,
  pickResPlanRows,
  resolveResAgentCode,
  resolveResReportKpiGroupIds
} from "../src/modules/payroll/res-report/res-report.fallback.pure";
import {
  DEFAULT_RES_TELEGRAM_SETTINGS,
  countMonSatDays,
  isValidYmd,
  mergeResTelegramSettings,
  normalizeResTelegramSettings,
  resolveDefaultReportDate,
  resolveResMonthSheetName,
  resolveResReportFilename,
  shouldSendResReportNow,
  toResTelegramSettingsDto
} from "../src/modules/payroll/res-report/res-report.settings.pure";
import {
  colIndex,
  colLetter,
  quoteSheet,
  safeText
} from "../src/modules/payroll/res-report/res-report.styles";
import type {
  ResReportData,
  ResSalesRow
} from "../src/modules/payroll/res-report/res-report.types";

describe("res-report settings & schedule (pure)", () => {
  it("normalizes defaults and clamps bounds", () => {
    const d = normalizeResTelegramSettings(null);
    expect(d).toEqual(DEFAULT_RES_TELEGRAM_SETTINGS);
    expect(d.includeHelperSheets).toBe(false);
    expect(mergeResTelegramSettings(d, { includeHelperSheets: true }).includeHelperSheets).toBe(
      true
    );
    const bad = normalizeResTelegramSettings({
      enabled: true,
      sendHour: 99,
      sendMinute: -5,
      messageThreadId: -10,
      sheetNameMode: "unknown",
      dateMode: "bad",
      chatId: "  -100123  "
    });
    expect(bad.sendHour).toBe(23);
    expect(bad.sendMinute).toBe(0);
    expect(bad.messageThreadId).toBeNull();
    expect(bad.sheetNameMode).toBe("month");
    expect(bad.dateMode).toBe("prev_workday");
    expect(bad.chatId).toBe("-100123");
  });

  it("preserves botToken when blank, clears only on clearBotToken, masks in DTO", () => {
    const s1 = mergeResTelegramSettings(DEFAULT_RES_TELEGRAM_SETTINGS, {
      botToken: "123456:SECRET_TOKEN"
    });
    expect(s1.botToken).toBe("123456:SECRET_TOKEN");
    const s2 = mergeResTelegramSettings(s1, { botToken: "   ", enabled: true });
    expect(s2.botToken).toBe("123456:SECRET_TOKEN");
    const dto = toResTelegramSettingsDto(s2, {
      hasFallbackBotToken: false,
      hasFallbackChatId: true,
      timezone: "Asia/Tashkent"
    });
    expect(dto.hasBotToken).toBe(true);
    expect(dto.hasFallbackChatId).toBe(true);
    expect("botToken" in dto).toBe(false);
    const s3 = mergeResTelegramSettings(s2, { clearBotToken: true });
    expect(s3.botToken).toBe("");
  });

  it("formats sheet names and filenames", () => {
    expect(resolveResMonthSheetName(2026, 11, "month")).toBe("NOYABR_2026");
    expect(resolveResMonthSheetName(2026, 12, "month")).toBe("DEKABR_2026");
    expect(resolveResMonthSheetName(2026, 12, "fixed_noyabr")).toBe("NOYABR_2026");
    expect(resolveResReportFilename(2026, 11, "2026-11-28")).toBe("РЕС_2026_11_ЗП_2026-11-28.xlsx");
  });

  it("resolves previous workday (Saturday on Monday) in tenant timezone", () => {
    // 2026-12-14 is Monday 09:00 Tashkent (04:00 UTC) -> Saturday 2026-12-12
    expect(
      resolveDefaultReportDate(new Date("2026-12-14T04:00:00Z"), "Asia/Tashkent", "prev_workday")
    ).toBe("2026-12-12");
    // 2026-12-15 is Tuesday -> Monday 2026-12-14
    expect(
      resolveDefaultReportDate(new Date("2026-12-15T04:00:00Z"), "Asia/Tashkent", "prev_workday")
    ).toBe("2026-12-14");
    // today mode
    expect(
      resolveDefaultReportDate(new Date("2026-12-14T04:00:00Z"), "Asia/Tashkent", "today")
    ).toBe("2026-12-14");
  });

  it("evaluates shouldSendResReportNow accurately", () => {
    const cfg = normalizeResTelegramSettings({
      enabled: true,
      chatId: "-1001",
      sendHour: 8,
      sendMinute: 30,
      skipSunday: true
    });
    // Thu 2026-12-17 08:29 Tashkent (03:29 UTC) -> false
    expect(
      shouldSendResReportNow(cfg, new Date("2026-12-17T03:29:00Z"), "Asia/Tashkent", true, "-1001")
    ).toBe(false);
    // Thu 2026-12-17 08:30 Tashkent (03:30 UTC) -> true
    expect(
      shouldSendResReportNow(cfg, new Date("2026-12-17T03:30:00Z"), "Asia/Tashkent", true, "-1001")
    ).toBe(true);
    // Already sent today -> false
    expect(
      shouldSendResReportNow(
        { ...cfg, lastSentDate: "2026-12-17" },
        new Date("2026-12-17T06:00:00Z"),
        "Asia/Tashkent",
        true,
        "-1001"
      )
    ).toBe(false);
    // Sun 2026-12-20 09:00 Tashkent (04:00 UTC) -> false when skipSunday=true
    expect(
      shouldSendResReportNow(cfg, new Date("2026-12-20T04:00:00Z"), "Asia/Tashkent", true, "-1001")
    ).toBe(false);
    // Missing token -> false
    expect(
      shouldSendResReportNow(cfg, new Date("2026-12-17T03:35:00Z"), "Asia/Tashkent", false, "-1001")
    ).toBe(false);
    // Disabled -> false
    expect(
      shouldSendResReportNow(
        { ...cfg, enabled: false },
        new Date("2026-12-17T03:35:00Z"),
        "Asia/Tashkent",
        true,
        "-1001"
      )
    ).toBe(false);
  });

  it("counts Mon-Sat days and validates YMD", () => {
    expect(countMonSatDays(2026, 11)).toBe(25); // Nov 2026 has 5 Sundays
    expect(countMonSatDays(2026, 12)).toBe(27); // Dec 2026 has 4 Sundays
    expect(countMonSatDays(2026, 11, 2)).toBe(1); // Nov 1 Sun, Nov 2 Mon
    expect(isValidYmd("2026-11-30")).toBe(true);
    expect(isValidYmd("2026-02-30")).toBe(false);
    expect(isValidYmd("bad")).toBe(false);
  });
});

describe("res-report domain helpers (pure)", () => {
  it("computes KPI bonus with 60.9% threshold and 120% cap", () => {
    expect(computeResKpiBonus(0.6089, 2_000_000)).toBe(0);
    expect(computeResKpiBonus(0.609, 2_000_000)).toBeCloseTo(1_218_000, 2);
    expect(computeResKpiBonus(1.0, 2_000_000)).toBe(2_000_000);
    expect(computeResKpiBonus(1.5, 2_000_000)).toBe(2_400_000);
    expect(computeResKpiBonus(NaN, 2_000_000)).toBe(0);
  });

  it("disambiguates KPI group per agent inside the same branch (Namangan 1 vs 2)", () => {
    const names = new Map([
      [1, "Помпи ЛП (kPl-1)"],
      [2, "Ливиал (kPl-1)"]
    ]);
    // Both groups contain the product; agent 1 is in group 1, agent 2 is in group 2
    expect(
      resolveRowKpiGroup({ agentGroupIds: [1], productGroupIds: [1, 2], groupNameById: names })
    ).toBe("Помпи ЛП (kPl-1)");
    expect(
      resolveRowKpiGroup({ agentGroupIds: [2], productGroupIds: [1, 2], groupNameById: names })
    ).toBe("Ливиал (kPl-1)");
    // Fallback to branch group if agent has none
    expect(
      resolveRowKpiGroup({
        agentGroupIds: [],
        productGroupIds: [1, 2],
        groupNameById: names,
        branchFallbackGroupIds: [2]
      })
    ).toBe("Ливиал (kPl-1)");
  });

  it("marks first active client order once per (agent, client) ignoring returns", () => {
    const rows: ResSalesRow[] = [
      {
        branch: "A",
        dateYmd: "2026-11-02",
        orderType: "Возврат с полки",
        clientCode: "C1",
        agentCode: "AG1",
        category: "X",
        productCode: "P1",
        priceType: "Naxt",
        amount: 100,
        kpiGroup: "K1",
        isFirstActiveClientOrder: false
      },
      {
        branch: "A",
        dateYmd: "2026-11-02",
        orderType: "Заказ",
        clientCode: "C1",
        agentCode: "AG1",
        category: "X",
        productCode: "P1",
        priceType: "Naxt",
        amount: 200,
        kpiGroup: "K1",
        isFirstActiveClientOrder: false
      },
      {
        branch: "A",
        dateYmd: "2026-11-03",
        orderType: "Заказ",
        clientCode: "C1",
        agentCode: "AG1",
        category: "X",
        productCode: "P2",
        priceType: "Naxt",
        amount: 300,
        kpiGroup: "K1",
        isFirstActiveClientOrder: false
      },
      {
        branch: "A",
        dateYmd: "2026-11-03",
        orderType: "Заказ",
        clientCode: "C2",
        agentCode: "AG1",
        category: "X",
        productCode: "P1",
        priceType: "Naxt",
        amount: 150,
        kpiGroup: "K1",
        isFirstActiveClientOrder: false
      },
      {
        branch: "A",
        dateYmd: "2026-11-03",
        orderType: "Заказ",
        clientCode: "C1",
        agentCode: "AG2",
        category: "X",
        productCode: "P1",
        priceType: "Naxt",
        amount: 150,
        kpiGroup: "K1",
        isFirstActiveClientOrder: false
      }
    ];
    markFirstActiveClientOrders(rows);
    expect(rows.map((r) => r.isFirstActiveClientOrder)).toEqual([false, true, false, true, true]);
  });

  it("matches RES payroll item names and maps regions", () => {
    const matched = matchResPayrollItemIds([
      { id: 10, name: "Дорожные", code: null },
      { id: 11, name: "Ноллаш", code: null },
      { id: 12, name: "KPI 1", code: null },
      { id: 13, name: "Доп бонус", code: null },
      { id: 14, name: "Учр бонус", code: null },
      { id: 15, name: "Общий KPI", code: null }
    ]);
    expect(matched.road).toBe(10);
    expect(matched.nollash).toBe(11);
    expect(matched.kpi1).toBe(12);
    expect(matched.dop).toBe(13);
    expect(matched.uchr).toBe(14);
    expect(matched.total).toBe(15);

    const lookup = buildBranchRegionLookup(
      [{ id: "b1", name: "Andijon", territories: ["Andijon viloyati"] }],
      [
        {
          id: "t1",
          name: "Vodiy",
          children: [{ id: "t2", name: "Andijon viloyati", children: [] }]
        }
      ]
    );
    expect(resolveRegionForBranch("Andijon", lookup)).toBe("Vodiy");
    expect(resolveRegionForBranch("Unknown", lookup)).toBe("Umumiy");
    expect(detectCashPaymentLabel(["Terminal", "Naxt"])).toBe("Naxt");
    expect(detectCashPaymentLabel(["Наличные"])).toBe("Наличные");
  });

  it("handles Excel helpers and formula injection safety", () => {
    expect(colLetter(1)).toBe("A");
    expect(colLetter(102)).toBe("CX");
    expect(colIndex("CX")).toBe(102);
    expect(quoteSheet("SAVDO_PLAN")).toBe("SAVDO_PLAN");
    expect(quoteSheet("KIRIM SUMMALARI ")).toBe("'KIRIM SUMMALARI '");
    expect(safeText("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(safeText("Jo'rayeva Zulayxo")).toBe("Jo'rayeva Zulayxo");
  });

  it("computes plan blocks & summary metrics consistently", () => {
    const data: ResReportData = {
      tenantId: 1,
      tenantName: "Test",
      tenantSlug: "test",
      timeZone: "Asia/Tashkent",
      year: 2026,
      month: 11,
      daysInMonth: 30,
      reportDateYmd: "2026-11-10",
      mainSheetName: "NOYABR_2026",
      planWorkDays: 25,
      elapsedWorkDays: 8,
      branches: ["Andijon"],
      categories: ["Cat"],
      priceTypes: ["Naxt"],
      teams: [
        {
          key: "t1",
          region: "Vodiy",
          branch: "Andijon",
          label: "Andijon",
          kpiLabels: ["K1", "", "", ""],
          agents: [
            {
              slotId: 1,
              userId: 1,
              code: "AG1",
              fullName: "Agent 1",
              branch: "Andijon",
              isVacant: false,
              isDismissed: false,
              dailyAttendance: new Array(31).fill(null),
              workedDays: 25,
              grid: {
                fix: 2_000_000,
                road: 1_000_000,
                nollash: 0,
                kpi: [2_000_000, 0, 0, 0],
                totalKpi: 0
              },
              kpiNames: ["K1", "", "", ""],
              kpiPlans: [10_000_000, 0, 0, 0],
              okb: 50,
              manual: { nollash: null, obshiy: null, dopBonus: 100_000, uchrBonus: null },
              expeditor: {
                userId: 9,
                name: "DS 1",
                workedDays: 25,
                fix: 2_500_000,
                road: 2_000_000,
                plan: 1_500_000
              }
            }
          ],
          supervisor: {
            slotId: 2,
            userId: 2,
            code: "SV1",
            fullName: "Svr 1",
            branch: "Andijon",
            dailyAttendance: new Array(31).fill(null),
            workedDays: 25,
            grid: {
              fix: 3_000_000,
              road: 2_000_000,
              nollash: 0,
              kpi: [2_000_000, 0, 0, 0],
              totalKpi: 0
            },
            manual: { nollash: null, obshiy: null, dopBonus: null, uchrBonus: null }
          }
        }
      ],
      salesRows: [
        {
          branch: "Andijon",
          dateYmd: "2026-11-10",
          orderType: "Заказ",
          clientCode: "C1",
          agentCode: "AG1",
          category: "Cat",
          productCode: "P1",
          priceType: "Naxt",
          amount: 11_000_000,
          kpiGroup: "K1",
          isFirstActiveClientOrder: true
        },
        {
          branch: "Andijon",
          dateYmd: "2026-11-10",
          orderType: "Возврат с полки по заказу",
          clientCode: "C1",
          agentCode: "AG1",
          category: "Cat",
          productCode: "P1",
          priceType: "Naxt",
          amount: 1_000_000,
          kpiGroup: "K1",
          isFirstActiveClientOrder: false
        }
      ],
      debtRows: [{ agentCode: "AG1", balance: -5_000_000, branch: "Andijon" }],
      matrixBranches: ["Andijon"],
      kpiMatrix: [],
      programPayments: [
        { branch: "Andijon", agentCode: "AG1", amount: 8_000_000, dateYmd: "2026-11-10" }
      ],
      cashDeskPayments: [
        { paymentType: "Naxt", branch: "Andijon", dateYmd: "2026-11-10", amount: 7_500_000 }
      ],
      planBlocks: [],
      cashPaymentLabel: "Naxt",
      generatedAtIso: "2026-11-10T10:00:00Z"
    };
    data.planBlocks = buildPlanBlocks(data.teams);
    expect(data.planBlocks).toHaveLength(1);
    const s = computeResSummary(data);
    expect(s.totalFact).toBe(10_000_000);
    expect(s.factPct).toBeCloseTo(1.0, 5);
    // Agent: 2M + 1M + 2M KPI + 100k dop = 5.1M; SVR: 3M + 2M + 2M KPI = 7M -> total 12.1M
    expect(s.totalPayroll).toBe(12_100_000);
    expect(s.totalDeliveryPayroll).toBe(6_000_000);
    expect(s.dailySales).toBe(11_000_000);
    expect(s.dailyProgramCash).toBe(8_000_000);
    expect(s.dailyCashDesk).toBe(7_500_000);
    expect(s.totalDebt).toBe(5_000_000);
  });

  it("covers res-report endpoints in route-permission-guard", () => {
    expect(matchRule("GET", "/api/:slug/payroll/res-report/settings")?.anyOf).toContain(
      "staff.zarplaty.view"
    );
    expect(matchRule("GET", "/api/:slug/payroll/res-report/download")?.anyOf).toContain(
      "staff.zarplaty.view"
    );
    expect(matchRule("PATCH", "/api/:slug/payroll/res-report/settings")?.anyOf).toContain(
      "staff.zarplaty.update"
    );
    expect(matchRule("POST", "/api/:slug/payroll/res-report/send")?.anyOf).toContain(
      "staff.zarplaty.update"
    );
    expect(matchRule("POST", "/api/:slug/payroll/res-report/test")?.anyOf).toContain(
      "staff.zarplaty.update"
    );
  });

  it("maps unbound Excel SKU T-0174 to active POMPI LIPUCHKA", () => {
    const skuToGroupId = new Map([["T-0174", 17]]);
    expect(fallbackResProductGroupIds([], "T-0174", skuToGroupId)).toEqual([17]);
    expect(fallbackResProductGroupIds([9], "T-0174", skuToGroupId)).toEqual([9]);
    expect(fallbackResProductGroupIds([], "UNKNOWN", skuToGroupId)).toEqual([]);
  });

  it("uses the four RES KPI groups when agent links point at leftover names", () => {
    expect(resolveResReportKpiGroupIds([12], [17, 3, 18, 4])).toEqual([17, 3, 18, 4]);
    expect(resolveResReportKpiGroupIds([12], [])).toEqual([12]);
  });

  it("fills empty agent salary grid from RES role defaults", () => {
    const filled = fallbackResSalaryGrid(
      { fix: 0, road: 0, nollash: 0, kpi: [0, 0, 0, 0], totalKpi: 0 },
      "agent",
      4
    );
    expect(filled.fix).toBe(2_000_000);
    expect(filled.road).toBe(1_000_000);
    expect(filled.nollash).toBe(600_000);
    expect(filled.kpi).toEqual([2_000_000, 2_400_000, 2_000_000, 0]);
    const kept = fallbackResSalaryGrid(
      { fix: 1_500_000, road: 0, nollash: 0, kpi: [0, 0], totalKpi: 0 },
      "agent",
      2
    );
    expect(kept.fix).toBe(1_500_000);
  });

  it("uses the latest prior month plans when the current month cost is zero", () => {
    const current = [{ kpi_group_id: 17, targets: [{ user_id: 1, work_slot_id: null, cost: 0 }] }];
    const october = [
      { kpi_group_id: 17, targets: [{ user_id: 1, work_slot_id: 8, cost: 20_000_000 }] }
    ];
    expect(pickResPlanRows(current, [{ year: 2026, month: 10, plans: october }])).toEqual(october);
    const live = [
      { kpi_group_id: 17, targets: [{ user_id: 1, work_slot_id: null, cost: 5_000_000 }] }
    ];
    expect(pickResPlanRows(live, [{ year: 2026, month: 10, plans: october }])).toEqual(live);
  });

  it("keeps a slot code unique when a loose agent reuses PMQQ002", () => {
    const slotCodes = new Set(["PMQQ002"]);
    expect(
      resolveResAgentCode({ slotCode: "PMQQ002", userCode: "DEL-26", userId: 26, slotCodes })
    ).toBe("PMQQ002");
    expect(
      resolveResAgentCode({ slotCode: null, userCode: "PMQQ002", userId: 102, slotCodes })
    ).toBe("U102");
    expect(resolveResAgentCode({ slotCode: null, userCode: "PMQQ099", userId: 9, slotCodes })).toBe(
      "PMQQ099"
    );
  });
});
