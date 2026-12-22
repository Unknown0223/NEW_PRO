/**
 * «AI jurnali» filtrlari (sof): query, sanoq, tavsif, anomaliya matni.
 */
import { describe, expect, it } from "vitest";
import {
  AI_HISTORY_ACTIONS,
  EMPTY_FILTERS,
  anomalyText,
  countActiveFilters,
  filtersSummary,
  filtersToQuery,
  formatWhen
} from "@/components/settings/ai-history.filter.pure";

describe("filtersToQuery", () => {
  it("bo‘sh filtrlar — bo‘sh satr", () => {
    expect(filtersToQuery(EMPTY_FILTERS)).toBe("");
  });

  it("qiymatlar query’ga tushadi", () => {
    const query = filtersToQuery(
      { action: "confirm", q: " savdo ", from: "2026-12-01", to: "2026-12-21" },
      { page: "2", limit: "30" }
    );
    expect(query).toContain("action=confirm");
    expect(query).toContain("q=savdo");
    expect(query).toContain("from=2026-12-01");
    expect(query).toContain("page=2");
    expect(query.startsWith("?")).toBe(true);
  });

  it("bo‘sh qo‘shimcha qiymat tushmaydi", () => {
    expect(filtersToQuery(EMPTY_FILTERS, { scope: "" })).toBe("");
  });
});

describe("countActiveFilters / filtersSummary", () => {
  it("faol filtrlar soni", () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(countActiveFilters({ action: "ask", q: "x", from: "2026-12-01", to: "" })).toBe(3);
  });

  it("tavsif o‘zbekcha va tushunarli", () => {
    expect(filtersSummary(EMPTY_FILTERS)).toBe("Barcha yozuvlar");
    const text = filtersSummary({ action: "denied", q: "", from: "2026-12-01", to: "2026-12-21" });
    expect(text).toContain("Ruxsat yo‘q");
    expect(text).toContain("01.12.2026");
    expect(text).toContain("21.12.2026");
  });
});

describe("anomalyText", () => {
  it("tunda va bir soatda matnlari", () => {
    expect(anomalyText({ kind: "burst", login: "aziz", count: 25, window: "10:00–11:00" })).toContain(
      "bir soatda 25"
    );
    expect(anomalyText({ kind: "night", login: "dilnoza", count: 6, window: "23:10–03:20" })).toContain(
      "ish vaqtidan tashqari 6"
    );
  });
});

describe("formatWhen / actions ro‘yxati", () => {
  it("sana noto‘g‘ri bo‘lsa — chiziqcha", () => {
    expect(formatWhen("salom")).toBe("—");
  });

  it("beshta amal turi bor", () => {
    expect(AI_HISTORY_ACTIONS.map((a) => a.id)).toEqual(["ask", "preview", "confirm", "export", "denied"]);
  });
});
