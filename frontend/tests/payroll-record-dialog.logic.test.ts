import { describe, expect, it } from "vitest";
import {
  buildKpiDetailCards,
  canEditManualAmount,
  filterLinesForFocus,
  hasKpiMetricValue,
  isFormulaDrivenLine,
  isGroupedKpiColumnName,
  isKpiBoardFocus,
  isKpiFocusLine,
  isManualYellowCell,
  shouldShowKpiCardsPanel,
  isSheetManualYellow,
  kpiCardVisibility,
  kpiGroupMetrics,
  lineReasonText,
  partitionAllowanceColumns,
  resolveKpiGroupIdForItem,
  sheetAllowanceSlots,
  sumLineAmounts,
  visibleKpiCardMetrics,
  type ItemLike,
  type LineLike
} from "@/lib/payroll/payroll-record-dialog.logic";
import { buildArticleCalcSteps } from "@/lib/payroll/payroll-article-calc.logic";
import {
  buildAllowanceBoardCards,
  isAllowancesBoardFocus
} from "@/lib/payroll/payroll-allowance-board.logic";

const manualItem: ItemLike = { id: 1, calc_type: "manual", system_key: null };
const formulaItem: ItemLike = { id: 2, calc_type: "formula", system_key: null };
const systemItem: ItemLike = { id: 3, calc_type: "system", system_key: "base" };

const formulaLine: LineLike = {
  item_id: 2,
  source: "kpi",
  formula_snapshot: "ЕСЛИ([KPI] < 60; 0; 1)",
  is_manual_override: false
};

const manualLine: LineLike = {
  item_id: 1,
  source: "manual",
  formula_snapshot: null,
  is_manual_override: false,
  note: "Доплата за командировку"
};

const overrideLine: LineLike = {
  item_id: 2,
  source: "kpi",
  formula_snapshot: "ЕСЛИ(...)",
  is_manual_override: true
};

describe("isFormulaDrivenLine", () => {
  it("formula_snapshot bilan formula hisoblanadi", () => {
    expect(isFormulaDrivenLine(formulaLine)).toBe(true);
  });

  it("qo‘lda override formula emas", () => {
    expect(isFormulaDrivenLine(overrideLine)).toBe(false);
  });

  it("source manual formulasiz", () => {
    expect(isFormulaDrivenLine(manualLine)).toBe(false);
  });
});

describe("canEditManualAmount", () => {
  it("formulasiz manual item — tahrirlash mumkin", () => {
    expect(canEditManualAmount({ editable: true, item: manualItem, line: manualLine })).toBe(true);
    expect(canEditManualAmount({ editable: true, item: manualItem, line: undefined })).toBe(true);
  });

  it("formula/KPI qatori — tahrirlash taqiqlangan", () => {
    expect(canEditManualAmount({ editable: true, item: formulaItem, line: formulaLine })).toBe(false);
    expect(canEditManualAmount({ editable: true, item: manualItem, line: formulaLine })).toBe(false);
  });

  it("draft emas yoki system — taqiqlangan", () => {
    expect(canEditManualAmount({ editable: false, item: manualItem, line: manualLine })).toBe(false);
    expect(canEditManualAmount({ editable: true, item: systemItem, line: undefined })).toBe(false);
  });
});

describe("isManualYellowCell", () => {
  it("faqat formulasiz qo‘lda yacheka sariq", () => {
    expect(isManualYellowCell({ item: manualItem, line: manualLine })).toBe(true);
    expect(isManualYellowCell({ item: formulaItem, line: formulaLine })).toBe(false);
  });
});

describe("isSheetManualYellow", () => {
  it("override yoki manual ustun sariq", () => {
    expect(isSheetManualYellow({ columnCalcType: "manual", isOverride: false })).toBe(true);
    expect(isSheetManualYellow({ columnCalcType: "formula", isOverride: true })).toBe(true);
    expect(isSheetManualYellow({ columnCalcType: "formula", isOverride: false })).toBe(false);
  });
});

describe("filterLinesForFocus", () => {
  const lines = [
    { item_id: 10, amount: 1 },
    { item_id: 20, amount: 2 },
    { item_id: 10, amount: 3 }
  ];

  it("null focus — hammasi", () => {
    expect(filterLinesForFocus(lines, null)).toEqual(lines);
  });

  it("KPI item focus — faqat shu item", () => {
    expect(filterLinesForFocus(lines, 10)).toEqual([
      { item_id: 10, amount: 1 },
      { item_id: 10, amount: 3 }
    ]);
  });
});

describe("resolveKpiGroupIdForItem / kpiGroupMetrics", () => {
  it("bonus link orqali guruh", () => {
    expect(
      resolveKpiGroupIdForItem(
        [
          { target_item_id: 28266, kpi_group_id: 19 },
          { target_item_id: 28267, kpi_group_id: 20 }
        ],
        28266
      )
    ).toBe(19);
    expect(resolveKpiGroupIdForItem([{ target_item_id: 1, kpi_group_id: 0 }], 1)).toBeNull();
  });

  it("guruh fact/plan foizi", () => {
    const m = kpiGroupMetrics(
      {
        fact_by_group: { "19": { cost: 900000 } },
        plan_by_group: { "19": { cost: 1000000 } }
      },
      19
    );
    expect(m.fact?.cost).toBe(900000);
    expect(m.plan?.cost).toBe(1000000);
    expect(m.pct).toBe(90);
  });
});

describe("lineReasonText", () => {
  it("note, override yoki manba sababi", () => {
    expect(lineReasonText(manualLine)).toBe("Доплата за командировку");
    expect(lineReasonText(overrideLine)).toBe("Изменено вручную (вместо формулы)");
    expect(lineReasonText(formulaLine)).toBe("Начислено по KPI-формуле");
    expect(
      lineReasonText({ item_id: 1, source: "manual", formula_snapshot: null, is_manual_override: false })
    ).toBe("Без формулы — сумма задана вручную");
  });
});

describe("kpiCardVisibility / visibleKpiCardMetrics", () => {
  it("faqat rejadagi tip — fakt shovqinini yashiradi", () => {
    expect(hasKpiMetricValue(0)).toBe(false);
    expect(hasKpiMetricValue(null)).toBe(false);
    expect(hasKpiMetricValue(900000)).toBe(true);
    // Reja summa (cost): AKB fakt bor — lekin ko‘rinmasin
    expect(
      visibleKpiCardMetrics({
        plan: { cost: 1000000, acb: 0, count: 0 },
        fact: { cost: 900000, acb: 2, count: 1 }
      }).map((m) => m.key)
    ).toEqual([]);
    // Reja AKB: faqat AKB
    const acb = visibleKpiCardMetrics({
      plan: { acb: 10 },
      fact: { acb: 8, cost: 900000, count: 3 }
    });
    expect(acb.map((m) => m.key)).toEqual(["acb"]);
    expect(acb[0]).toEqual({ key: "acb", label: "АКБ", plan: 10, fact: 8 });
  });

  it("savdo summasi ≠ hisob; takroriy nom yashirin; cost reja", () => {
    const vis = kpiCardVisibility({
      groupId: 1,
      groupName: "KPI 2",
      itemId: 10,
      itemName: "KPI 2",
      salary: 450000,
      pct: 90,
      plan: { cost: 1000000 },
      fact: { cost: 900000, acb: 1, count: 1 }
    });
    expect(vis.showItem).toBe(false);
    expect(vis.showSalesSum).toBe(true);
    expect(vis.salesSum).toBe(900000);
    expect(vis.showCalculated).toBe(true);
    expect(vis.showPlanCost).toBe(true);
    expect(vis.showPct).toBe(true);
    expect(vis.metrics).toEqual([]);
    const acbOnly = kpiCardVisibility({
      groupId: 1,
      groupName: "G1",
      itemId: 10,
      itemName: "KPI 1",
      salary: 100,
      pct: 80,
      plan: { acb: 5 },
      fact: { acb: 4, cost: 999 }
    });
    expect(acbOnly.showPlanCost).toBe(false);
    expect(acbOnly.showSalesSum).toBe(false);
    expect(acbOnly.showPct).toBe(false);
    expect(acbOnly.showItem).toBe(true);
    expect(acbOnly.metrics.map((m) => m.key)).toEqual(["acb"]);
  });

  it("tasdiqlanmagan reja: fakt summasi + plan 0 + hisob ko‘rinadi", () => {
    const vis = kpiCardVisibility({
      groupId: 1,
      groupName: "LIVIAL_B",
      itemId: 10,
      itemName: "KPI 1",
      salary: 0,
      pct: null,
      plan: {},
      fact: { cost: 1830650, acb: 2 }
    });
    expect(vis.showSalesSum).toBe(true);
    expect(vis.salesSum).toBe(1830650);
    expect(vis.showPlanCost).toBe(true);
    expect(vis.planCost).toBe(0);
    expect(vis.showPct).toBe(false);
    expect(vis.showCalculated).toBe(true);
    expect(vis.metrics).toEqual([]);
  });
});

describe("buildArticleCalcSteps", () => {
  it("Дорожные: to‘liq summa, kunlar, hisob, natija", () => {
    const steps = buildArticleCalcSteps({
      itemId: 28264,
      amount: 925925.93,
      planDays: 27,
      workedDays: 25,
      itemParts: { "28264": 1000000 }
    });
    expect(steps.map((s) => s.key)).toEqual(["full", "plan", "worked", "daily", "result"]);
    expect(steps.find((s) => s.key === "full")?.value).toBe(1000000);
    expect(steps.find((s) => s.key === "daily")?.value).toBeCloseTo(1000000 / 27, 5);
    expect(steps.find((s) => s.key === "result")?.value).toBe(925925.93);
  });

  it("to‘liq summa yo‘q — faqat bor qiymatlar", () => {
    const steps = buildArticleCalcSteps({
      itemId: 1,
      amount: 100,
      planDays: 0,
      workedDays: null,
      itemParts: {}
    });
    expect(steps.map((s) => s.key)).toEqual(["result"]);
  });
});

describe("isKpiBoardFocus / shouldShowKpiCardsPanel", () => {
  it("faqat 'kpi' board", () => {
    expect(isKpiBoardFocus("kpi")).toBe(true);
    expect(isKpiBoardFocus(null)).toBe(false);
    expect(isKpiBoardFocus(12)).toBe(false);
    expect(isAllowancesBoardFocus("allowances")).toBe(true);
    expect(isAllowancesBoardFocus("kpi")).toBe(false);
  });

  it("Дорожные — KPI emas; KPI 1 — KPI", () => {
    expect(isKpiFocusLine({ source: "formula", item_name: "Дорожные" })).toBe(false);
    expect(isKpiFocusLine({ source: "kpi", item_name: "KPI 1" })).toBe(true);
    expect(isKpiFocusLine({ source: "formula", item_name: "KPI 2" })).toBe(true);
    expect(shouldShowKpiCardsPanel({ focus: 5, focusLine: { source: "formula", item_name: "Дорожные" } })).toBe(
      false
    );
    expect(shouldShowKpiCardsPanel({ focus: null, focusLine: null })).toBe(true);
    expect(shouldShowKpiCardsPanel({ focus: "kpi", focusLine: null })).toBe(true);
    expect(shouldShowKpiCardsPanel({ focus: "allowances", focusLine: null })).toBe(false);
  });
});

describe("buildAllowanceBoardCards", () => {
  it("Дорожные + Nollash + KPI guruhlari", () => {
    const cards = buildAllowanceBoardCards({
      lines: [
        { item_id: 1, item_name: "Дорожные", item_type: "allowance", amount: 40000, source: "formula" },
        { item_id: 10, item_name: "KPI 1", item_type: "allowance", amount: 100, source: "kpi" },
        { item_id: 11, item_name: "KPI 2", item_type: "allowance", amount: 200, source: "kpi" },
        { item_id: 2, item_name: "Nollash", item_type: "allowance", amount: 0, source: "manual" },
        { item_id: 99, item_name: "Штраф", item_type: "deduction", amount: 5, source: "manual" }
      ],
      links: [
        { target_item_id: 10, kpi_group_id: 19 },
        { target_item_id: 11, kpi_group_id: 20 }
      ],
      groups: [
        { id: 19, name: "A" },
        { id: 20, name: "B" }
      ],
      kpi: {
        plan_by_group: { "19": { cost: 1 }, "20": { cost: 2 } },
        fact_by_group: { "19": { cost: 1 }, "20": { cost: 2 } }
      }
    });
    expect(cards.filter((c) => c.kind === "article").map((c) => (c.kind === "article" ? c.name : ""))).toEqual([
      "Дорожные",
      "Nollash"
    ]);
    expect(cards.filter((c) => c.kind === "kpi")).toHaveLength(2);
  });
});

describe("partitionAllowanceColumns / sumLineAmounts", () => {
  it("KPI 1–4 ni guruhlaydi, Общий KPI ni qoldiradi", () => {
    const { kpiCols, otherCols } = partitionAllowanceColumns([
      { name: "Дорожные" },
      { name: "KPI 1" },
      { name: "KPI 2" },
      { name: "Общий KPI" },
      { name: "KPI 3" }
    ]);
    expect(kpiCols.map((c) => c.name)).toEqual(["KPI 1", "KPI 2", "KPI 3"]);
    expect(otherCols.map((c) => c.name)).toEqual(["Дорожные", "Общий KPI"]);
    expect(isGroupedKpiColumnName("KPI 4")).toBe(true);
    expect(isGroupedKpiColumnName("Общий KPI")).toBe(false);
  });

  it("KPI summasini hisoblaydi", () => {
    expect(sumLineAmounts({ "10": 100, "20": 50, "30": 7 }, [10, 20])).toBe(150);
  });

  it("sheet slotlari: KPI o‘rnida bitta, Общий KPI keyin", () => {
    const slots = sheetAllowanceSlots([
      { name: "Дорожные" },
      { name: "KPI 1" },
      { name: "KPI 2" },
      { name: "Общий KPI" }
    ]);
    expect(slots.map((s) => (s.type === "item" ? s.col.name : "KPI"))).toEqual(["Дорожные", "KPI", "Общий KPI"]);
  });
});

describe("buildKpiDetailCards", () => {
  const links = [
    { target_item_id: 10, kpi_group_id: 19 },
    { target_item_id: 20, kpi_group_id: 20 }
  ];
  const groups = [
    { id: 19, name: "[01]_A" },
    { id: 20, name: "[02]_B" }
  ];
  const lines = [
    { item_id: 10, item_name: "KPI 1", amount: 1114286 },
    { item_id: 20, item_name: "KPI 2", amount: 205714 }
  ];
  const kpi = {
    fact_by_group: { "19": { cost: 900000, count: 1 }, "20": { cost: 700000 } },
    plan_by_group: { "19": { cost: 1000000, count: 0 }, "20": { cost: 1000000 } }
  };

  it("barcha guruh kartochkalari: plan, fact, foiz, oylik", () => {
    const cards = buildKpiDetailCards({ links, groups, lines, kpi });
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      groupName: "[01]_A",
      salary: 1114286,
      pct: 90,
      plan: { cost: 1000000, count: 0 },
      fact: { cost: 900000, count: 1 }
    });
  });

  it("faqat bitta KPI item", () => {
    const cards = buildKpiDetailCards({ links, groups, lines, kpi, onlyItemId: 20 });
    expect(cards).toHaveLength(1);
    expect(cards[0]?.groupId).toBe(20);
    expect(cards[0]?.pct).toBe(70);
  });

  it("onlyItemId -1 — bo‘sh", () => {
    expect(buildKpiDetailCards({ links, groups, lines, kpi, onlyItemId: -1 })).toEqual([]);
  });

  it("link yo‘q — KPI qatorlari + snapshot dan fallback", () => {
    const cards = buildKpiDetailCards({
      links: [],
      groups,
      lines: [
        { item_id: 10, item_name: "KPI 1", amount: 1114286, source: "kpi" },
        { item_id: 20, item_name: "KPI 2", amount: 205714, source: "kpi" }
      ],
      kpi
    });
    expect(cards.length).toBeGreaterThanOrEqual(2);
    expect(cards[0]?.salary).toBe(1114286);
    expect(cards[0]?.pct).toBe(90);
    expect(cards[1]?.pct).toBe(70);
  });
});
