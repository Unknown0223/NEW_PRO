import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIMITS,
  LIMIT_MAX,
  LIMIT_MIN,
  quotaState,
  resolveLimits,
  sanitizeLimits,
  usageDayKey
} from "../src/modules/ai/ai.limits";

describe("resolveLimits", () => {
  it("standart qiymat va rol koeffitsiyenti: agent 0.5x, admin 30x", () => {
    const agent = resolveLimits({ role: "agent" });
    expect(agent.ask).toBe(Math.round(DEFAULT_LIMITS.ask * 0.5));
    const admin = resolveLimits({ role: "admin" });
    expect(admin.ask).toBe(Math.min(LIMIT_MAX, DEFAULT_LIMITS.ask * 30));
  });

  it("tenant qiymati standartni almashtiradi", () => {
    const limits = resolveLimits({ role: "operator", tenant: { ask: 400 } });
    expect(limits.ask).toBe(400 * 2);
    expect(limits.write).toBe(DEFAULT_LIMITS.write * 2);
  });

  it("env faqat toraytiradi — tenant qiymatidan katta bo‘la olmaydi", () => {
    const limits = resolveLimits({
      role: "operator",
      tenant: { ask: 400 },
      env: { ask: 1000 }
    });
    expect(limits.ask).toBe(400 * 2);

    const capped = resolveLimits({ role: "operator", tenant: { ask: 400 }, env: { ask: 50 } });
    expect(capped.ask).toBe(50 * 2);
  });

  it("chegaralar LIMIT_MIN..LIMIT_MAX oralig‘ida", () => {
    const low = resolveLimits({ role: "agent", tenant: { ask: LIMIT_MIN } });
    expect(low.ask).toBeGreaterThanOrEqual(LIMIT_MIN);
    const high = resolveLimits({ role: "admin", tenant: { ask: LIMIT_MAX } });
    expect(high.ask).toBeLessThanOrEqual(LIMIT_MAX);
  });
});

describe("sanitizeLimits", () => {
  it("noto‘g‘ri va manfiy qiymatlarni tashlaydi, qolganini qirqadi", () => {
    expect(sanitizeLimits({ ask: -5, write: "abc", voice: 12.9, export: 1 })).toEqual({
      voice: 12,
      export: LIMIT_MIN
    });
  });

  it("massiv yoki null — bo‘sh obyekt", () => {
    expect(sanitizeLimits(null)).toEqual({});
    expect(sanitizeLimits([1, 2])).toEqual({});
  });
});

describe("quotaState", () => {
  it("used <= limit bo‘lsa ruxsat, undan oshsa yo‘q", () => {
    expect(quotaState("ask", 10, 10).allowed).toBe(true);
    expect(quotaState("ask", 11, 10).allowed).toBe(false);
    expect(quotaState("ask", 3, 10).remaining).toBe(7);
  });
});

describe("usageDayKey", () => {
  it("Toshkent kuni bo‘yicha kalit (UTC 20:00 = Toshkent keyingi kuni 01:00)", () => {
    expect(usageDayKey(new Date("2026-12-21T20:00:00Z"))).toBe("2026-12-22");
    expect(usageDayKey(new Date("2026-12-21T18:00:00Z"))).toBe("2026-12-21");
  });
});
