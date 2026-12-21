/** Pure logic tests — AI javobini boyitish: diagramma, faktlar, keyingi savollar. */
import { describe, expect, it } from "vitest";
import { buildChartForTable, buildCharts, parseNumericCell } from "../src/modules/ai/ai.charts";
import { enrichAnswer, buildSpeech, cleanForSpeech } from "../src/modules/ai/ai.enrich";
import { buildClarify, buildFollowUps } from "../src/modules/ai/ai.followups";
import { buildInsights, buildInsightsForTable } from "../src/modules/ai/ai.insights";
import type { AiAnswer, AiTableResult } from "../src/modules/ai/ai.types";

const moneyTable: AiTableResult = {
  title: "Savdo agentlar bo‘yicha",
  summary: "5 ta agent",
  columns: ["Agent", "Savdo", "Buyurtma"],
  rows: [
    ["Aziz", "1 250 000 so'm", "12"],
    ["Bekzod", "800 000 so'm", "8"],
    ["Dilnoza", "2 000 000 so'm", "20"],
    ["Jasur", "450 000 so'm", "4"]
  ]
};

const trendTable: AiTableResult = {
  title: "Kunlik savdo dinamikasi",
  summary: "Oxirgi 8 kun",
  columns: ["Sana", "Savdo"],
  rows: [
    ["01.12.2026", "100 000 so'm"],
    ["02.12.2026", "120 000 so'm"],
    ["03.12.2026", "90 000 so'm"],
    ["04.12.2026", "130 000 so'm"],
    ["05.12.2026", "150 000 so'm"],
    ["06.12.2026", "170 000 so'm"],
    ["07.12.2026", "210 000 so'm"],
    ["08.12.2026", "230 000 so'm"]
  ]
};

describe("parseNumericCell", () => {
  it("pul formatini o‘qiydi", () => {
    expect(parseNumericCell("1 250 000 so'm")).toBe(1_250_000);
  });
  it("bo‘sh qiymat", () => {
    expect(parseNumericCell("—")).toBeUndefined();
  });
  it("kasr son", () => {
    expect(parseNumericCell("12,5")).toBe(12.5);
  });
  it("matn son emas", () => {
    expect(parseNumericCell("Ha")).toBeUndefined();
  });
});

describe("buildChartForTable", () => {
  it("agent jadvalidan diagramma yasaydi", () => {
    const chart = buildChartForTable(moneyTable);
    expect(chart).toBeDefined();
    expect(chart!.labels).toEqual(["Aziz", "Bekzod", "Dilnoza", "Jasur"]);
    expect(chart!.series[0]!.values).toEqual([1_250_000, 800_000, 2_000_000, 450_000]);
    expect(chart!.format).toBe("money");
    expect(chart!.kind).toBe("bar");
  });
  it("sana ustuni bo‘lsa — area (7+ qator)", () => {
    const chart = buildChartForTable(trendTable);
    expect(chart!.kind).toBe("area");
  });
  it("kam qatorli jadval diagramma bermaydi", () => {
    expect(buildChartForTable({ ...moneyTable, rows: [["Aziz", "1 so'm", "1"]] })).toBeUndefined();
  });
  it("imkoniyatlar jadvali chizilmaydi", () => {
    expect(buildChartForTable({ ...moneyTable, title: "Imkoniyatlar" })).toBeUndefined();
  });
  it("ko‘pi bilan 2 ta diagramma", () => {
    expect(buildCharts([moneyTable, trendTable, { ...moneyTable, title: "Boshqa" }])).toHaveLength(
      2
    );
  });
});

describe("buildInsights", () => {
  it("jami va eng yuqori qiymatni hisoblaydi", () => {
    const insights = buildInsightsForTable(moneyTable);
    const labels = insights.map((item) => item.label);
    expect(labels[0]).toContain("Jami");
    expect(insights[0]!.value).toMatch(/4\s*500\s*000/);
    expect(labels).toContain("Eng yuqori");
    expect(insights[1]!.value).toContain("Dilnoza");
    expect(insights[1]!.hint).toContain("%");
  });
  it("vaqt qatorida o‘sishni aniqlaydi", () => {
    const insights = buildInsightsForTable(trendTable);
    const change = insights.find((item) => item.label === "Davr o‘zgarishi");
    expect(change).toBeDefined();
    expect(change!.value.startsWith("+")).toBe(true);
    expect(change!.tone).toBe("good");
  });
  it("«Ko‘rsatkich / Qiymat» jadvalida yig‘indi hisoblanmaydi", () => {
    const metrics: AiTableResult = {
      title: "Pul oqimi",
      summary: "Bugun",
      columns: ["Ko‘rsatkich", "Jami"],
      rows: [
        ["Ochilish", "1 000 000 so'm"],
        ["Kirim", "500 000 so'm"],
        ["Chiqim", "300 000 so'm"],
        ["Yopilish", "1 200 000 so'm"]
      ]
    };
    const insights = buildInsightsForTable(metrics);
    expect(insights).toHaveLength(1);
    expect(insights[0]!.label).toBe("Eng katta ko‘rsatkich");
    expect(insights[0]!.value).toContain("Yopilish");
  });
  it("bo‘sh jadval → bo‘sh ro‘yxat", () => {
    expect(buildInsights([])).toEqual([]);
  });
});

describe("buildFollowUps", () => {
  it("savdo intenti uchun agent/mahsulot variantlari", () => {
    const items = buildFollowUps({ intent: "sales.summary", groups: [moneyTable] });
    expect(items.some((item) => item.question.includes("agentlar"))).toBe(true);
    expect(items.some((item) => item.question.includes("mahsulot"))).toBe(true);
  });
  it("eksport varianti qo‘shiladi", () => {
    const items = buildFollowUps({
      intent: "sales.summary",
      question: "Shu oy savdo",
      groups: [moneyTable],
      hasExport: false
    });
    expect(items[0]!.kind).toBe("export");
    expect(items[0]!.question).toBe("Shu oy savdo Excelda");
  });
  it("eksport bo‘lsa — takrorlanmaydi", () => {
    const items = buildFollowUps({
      intent: "sales.summary",
      question: "Shu oy savdo",
      groups: [moneyTable],
      hasExport: true
    });
    expect(items.some((item) => item.kind === "export")).toBe(false);
  });
  it("ovozli rejimda 3 tadan ko‘p emas", () => {
    const items = buildFollowUps({ intent: "sales.summary", groups: [moneyTable], voice: true });
    expect(items.length).toBeLessThanOrEqual(3);
  });
  it("callable savol noaniq bo‘lsa — umumiy variantlar", () => {
    const items = buildFollowUps({ intent: "unknown.intent" });
    expect(items.length).toBeGreaterThan(0);
  });
});

describe("buildClarify", () => {
  it("yetishmayotgan maydonlar uchun misol variantlari", () => {
    const clarify = buildClarify({ missing: ["yangi narx"], question: "SKU-001 narxini qil" });
    expect(clarify).toBeDefined();
    expect(clarify!.question).toContain("yangi narx");
    expect(clarify!.options[0]!.question).toContain("150000");
  });
  it("misoli yo‘q maydon — umumiy variantlar", () => {
    const clarify = buildClarify({ missing: ["noma'lum maydon"] });
    expect(clarify!.options.length).toBeGreaterThanOrEqual(3);
  });
  it("aniq savolga clarify berilmaydi (help)", () => {
    expect(buildClarify({ intent: "help.capabilities" })).toBeUndefined();
  });
});

describe("enrichAnswer", () => {
  const base: AiAnswer = {
    title: "Savdo yakuni",
    intent: "sales.summary",
    summary: ["4 500 000 so‘m savdo"],
    lines: ["4 500 000 so‘m savdo"],
    groups: [moneyTable],
    actions: [],
    denied: [],
    meta: { tools: ["sales.summary"], durationMs: 12, truncated: false }
  };

  it("diagramma, fakt va keyingi savollarni qo‘shadi", () => {
    const enriched = enrichAnswer({ answer: base, question: "Shu oy savdo" });
    expect(enriched.charts?.length).toBe(1);
    expect(enriched.insights?.length).toBeGreaterThan(0);
    expect(enriched.followUps?.length).toBeGreaterThan(0);
    expect(enriched.speech).toContain("Savdo yakuni");
  });

  it("jadvalsiz javobda aniqlashtirish beriladi", () => {
    const enriched = enrichAnswer({
      answer: { ...base, groups: [], summary: [], lines: [] },
      question: "savdo"
    });
    expect(enriched.clarify).toBeDefined();
    expect(enriched.followUps).toEqual([]);
    expect(enriched.speech).toContain("Variantlar");
  });

  it("ovoz meta javobga qo‘shiladi", () => {
    const enriched = enrichAnswer({
      answer: base,
      question: "bugun savdo",
      voice: {
        transcript: "salec bugun savdo",
        normalized: "salec bugun savdo",
        wakeWord: "salec",
        lang: "uz-UZ"
      }
    });
    expect(enriched.voice?.wakeWord).toBe("salec");
  });

  it("ruxsat cheklovi — birinchi variant ruxsatlar", () => {
    const enriched = enrichAnswer({
      answer: { ...base, groups: [], denied: [{ tool: "payroll.list", reason: "Ruxsat yo‘q" }] }
    });
    expect(enriched.followUps?.[0]?.id).toBe("follow-permissions");
    expect(enriched.speech).toContain("ruxsat");
  });
});

describe("buildSpeech", () => {
  it("markdown belgilarini tozalaydi", () => {
    expect(cleanForSpeech("**Jami**: 1 000 | so'm")).not.toContain("*");
  });
  it("uzun matnni qisqartiradi", () => {
    const speech = buildSpeech({
      title: "Sarlavha",
      intent: "test",
      summary: [Array.from({ length: 60 }, (_, i) => `gap ${i}`).join(". ")],
      lines: [],
      groups: [],
      actions: [],
      denied: [],
      meta: { tools: [], durationMs: 0, truncated: false }
    });
    expect(speech.length).toBeLessThanOrEqual(701);
  });
});
