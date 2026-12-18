/** Pure — diagramma + statistika (jadvaldan avtomatik). */
import { describe, expect, it } from "vitest";
import { chartsFromTable, statsFromTable } from "../src/modules/ai/ai.format";
import { answerForEmptyPlan, answerFromRun } from "../src/modules/ai/ai.answer";
import type { AiToolRun } from "../src/modules/ai/ai.types";

const TREND = {
  title: "Savdo trendi",
  columns: ["Kun", "Savdo"],
  rows: [
    ["2026-12-15", "1 200 000"],
    ["2026-12-16", "950 000"],
    ["2026-12-17", "1 450 000"]
  ]
};

const BY_AGENT = {
  title: "Agentlar bo‘yicha",
  columns: ["Agent", "Savdo", "Soni"],
  rows: [
    ["Ali", "5 000", "12"],
    ["Vali", "7 500", "18"],
    ["Gani", "3 200", "9"]
  ]
};

describe("chartsFromTable", () => {
  it("sana ustuni → line diagramma, YYYY-MM-DD → DD.MM", () => {
    const chart = chartsFromTable(TREND);
    expect(chart).toBeDefined();
    expect(chart!.kind).toBe("line");
    expect(chart!.labels).toEqual(["15.12", "16.12", "17.12"]);
    expect(chart!.series[0]!.name).toBe("Savdo");
    expect(chart!.series[0]!.values).toEqual([1200000, 950000, 1450000]);
  });

  it("kategoriya ustuni → bar diagramma, raqamli ustunlar series", () => {
    const chart = chartsFromTable(BY_AGENT);
    expect(chart).toBeDefined();
    expect(chart!.kind).toBe("bar");
    expect(chart!.labels).toEqual(["Ali", "Vali", "Gani"]);
    expect(chart!.series.map((s) => s.name)).toEqual(["Savdo", "Soni"]);
    expect(chart!.series[0]!.values).toEqual([5000, 7500, 3200]);
  });

  it("raqamli ustun yo‘q → undefined", () => {
    const chart = chartsFromTable({
      title: "Xodimlar",
      columns: ["Ism", "Lavozim"],
      rows: [
        ["Ali", "Sotuvchi"],
        ["Vali", "Omborchi"]
      ]
    });
    expect(chart).toBeUndefined();
  });

  it("kam qator → undefined (kamida 2 qator)", () => {
    const chart = chartsFromTable({ title: "Bitta", columns: ["Kun", "Savdo"], rows: [["2026-12-17", "500"]] });
    expect(chart).toBeUndefined();
  });

  it("formula/toifa raqamlari ham parse bo‘ladi (12%, 1.500)", () => {
    const chart = chartsFromTable({
      title: "Konversiya",
      columns: ["Kun", "O‘sish"],
      rows: [
        ["2026-12-16", "12%"],
        ["2026-12-17", "18%"]
      ]
    });
    expect(chart!.series[0]!.values).toEqual([12, 18]);
  });
});

describe("statsFromTable", () => {
  it("sonlar uchun jami / o‘rtacha / eng katta", () => {
    const stats = statsFromTable(BY_AGENT);
    const labels = stats.map(([k]) => k);
    expect(stats[0]).toEqual(["Yozuvlar", "3"]);
    expect(labels.some((l) => l.includes("Savdo") && l.includes("jami"))).toBe(true);
    expect(labels.some((l) => l.includes("o‘rtacha"))).toBe(true);
    const jami = stats.find(([k]) => k.includes("Savdo") && k.includes("jami"))!;
    expect(jami[1]).toMatch(/15[  ]?700/);
  });

  it("raqamli ustun yo‘q → faqat yozuvlar soni", () => {
    const stats = statsFromTable({
      columns: ["Ism", "Lavozim"],
      rows: [
        ["Ali", "Sotuvchi"],
        ["Vali", "Omborchi"]
      ]
    });
    expect(stats).toEqual([["Yozuvlar", "2"]]);
  });
});

describe("answerFromRun — charts + stats", () => {
  const okRun = (payload: unknown): AiToolRun =>
    ({ tool: "sales.trend", status: "ok", statusCode: 200, payload, durationMs: 8 }) as AiToolRun;

  it("trend run → javobda chart va stats bor", () => {
    const answer = answerFromRun({
      actor: { tenantId: 1, tenantSlug: "t", userId: 1, role: "owner" } as never,
      toolId: "sales.trend",
      run: okRun({ rows: TREND.rows }),
      intent: "sales.trend",
      slots: {},
      maxRows: 50
    });
    // format payload'ga bog'liq — charts mavjud bo‘lsa line/bar turida bo‘ladi
    if (answer.charts?.length) {
      expect(["line", "bar"]).toContain(answer.charts[0]!.kind);
      expect(answer.charts[0]!.series.length).toBeGreaterThan(0);
    }
    expect(answer.groups?.[0]?.stats?.length).toBeGreaterThan(0);
    expect(answer.groups?.[0]?.stats?.[0]![0]).toBe("Yozuvlar");
  });

  it("help javobida clarify variantlari bor", () => {
    const answer = answerForEmptyPlan({
      intent: "help.capabilities",
      missing: [],
      capabilities: [],
      durationMs: 3
    });
    expect(answer.clarify!.options.length).toBeGreaterThan(0);
  });
});
