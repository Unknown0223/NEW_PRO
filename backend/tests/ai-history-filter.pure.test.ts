/**
 * Tarix filtrlari va anomaliyalar (sof).
 */
import { describe, expect, it } from "vitest";
import {
  buildAiHistoryWhere,
  dayEnd,
  dayStart,
  isHistoryAction,
  parseHistoryFilters,
  textConditions
} from "../src/modules/ai/ai.history.filter.pure";
import {
  anomalyKey,
  detectAnomalies,
  hourInTashkent,
  isNightHour,
  type AnomalyInputRow
} from "../src/modules/ai/ai.anomaly";

describe("buildAiHistoryWhere", () => {
  it("asosiy shart — tenant va ai_assistant", () => {
    expect(buildAiHistoryWhere(7, undefined, {})).toEqual({
      tenant_id: 7,
      entity_type: "ai_assistant"
    });
  });

  it("foydalanuvchi cheklovi", () => {
    const where = buildAiHistoryWhere(7, 42, {}) as Record<string, unknown>;
    expect(where.actor_user_id).toBe(42);
  });

  it("amal filtri faqat ma’lum turlar uchun", () => {
    expect((buildAiHistoryWhere(1, undefined, { action: "confirm" }) as Record<string, unknown>).action).toBe(
      "ai.confirm"
    );
    expect((buildAiHistoryWhere(1, undefined, { action: "hack" }) as Record<string, unknown>).action).toBeUndefined();
  });

  it("sana oralig‘i kun boshidan/oxirigacha", () => {
    const where = buildAiHistoryWhere(1, undefined, { from: "2026-12-01", to: "2026-12-21" }) as {
      created_at?: { gte?: Date; lte?: Date };
    };
    expect(where.created_at?.gte?.getHours()).toBe(0);
    expect(where.created_at?.lte?.getHours()).toBe(23);
  });

  it("noto‘g‘ri sana e’tiborsiz qoldiriladi", () => {
    const where = buildAiHistoryWhere(1, undefined, { from: "salom" }) as Record<string, unknown>;
    expect(where.created_at).toBeUndefined();
  });

  it("matn qidiruvi savol va amal bo‘yicha", () => {
    const where = buildAiHistoryWhere(1, undefined, { q: "savdo" }) as { OR?: unknown[] };
    expect(where.OR).toHaveLength(2);
    expect(textConditions("  ")).toEqual([]);
  });
});

describe("parseHistoryFilters", () => {
  it("query’dan xavfsiz o‘qiydi", () => {
    expect(parseHistoryFilters({ action: "export", q: "hisobot", from: "2026-12-01" })).toEqual({
      action: "export",
      q: "hisobot",
      from: "2026-12-01"
    });
    expect(parseHistoryFilters({ action: "rm -rf" })).toEqual({});
    expect(parseHistoryFilters({})).toEqual({});
  });

  it("isHistoryAction / dayStart / dayEnd", () => {
    expect(isHistoryAction("denied")).toBe(true);
    expect(isHistoryAction("oops")).toBe(false);
    expect(dayStart(undefined)).toBeUndefined();
    expect(dayEnd("yo‘q")).toBeUndefined();
  });
});

describe("anomaliya", () => {
  const row = (minute: number, actorId = 5, hour = 10): AnomalyInputRow => ({
    id: minute,
    actorId,
    login: "aziz",
    createdAt: new Date(Date.UTC(2026, 11, 21, hour - 5, minute, 0)).toISOString()
  });

  it("bir soatda 20+ so‘rov — burst", () => {
    const rows = Array.from({ length: 21 }, (_, i) => row(i));
    const found = detectAnomalies(rows);
    expect(found).toHaveLength(1);
    expect(found[0].kind).toBe("burst");
    expect(found[0].login).toBe("aziz");
  });

  it("kam so‘rov — anomaliya yo‘q", () => {
    expect(detectAnomalies(Array.from({ length: 5 }, (_, i) => row(i)))).toEqual([]);
  });

  it("tungi soatlar (Toshkent)", () => {
    expect(hourInTashkent(new Date(Date.UTC(2026, 11, 21, 19, 0)).toISOString())).toBe(0);
    expect(isNightHour(23)).toBe(true);
    expect(isNightHour(3)).toBe(true);
    expect(isNightHour(10)).toBe(false);
  });

  it("tunda 5+ so‘rov — night", () => {
    /* 03:00 Toshkent = 22:00 UTC (oldingi kun). */
    const rows = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      actorId: 9,
      login: "dilnoza",
      createdAt: new Date(Date.UTC(2026, 11, 20, 22, i, 0)).toISOString()
    }));
    const found = detectAnomalies(rows);
    expect(found.some((a) => a.kind === "night")).toBe(true);
  });

  it("kunlik kalit barqaror", () => {
    const found = detectAnomalies(Array.from({ length: 21 }, (_, i) => row(i)));
    expect(anomalyKey(found[0], "2026-12-21")).toBe("anomaly:2026-12-21:burst:5");
  });
});
