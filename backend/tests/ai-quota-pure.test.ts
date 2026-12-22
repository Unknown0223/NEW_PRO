/**
 * AI kvota sof hisob-kitoblari: foiz, «yaqin» holati, ogohlantirish matni,
 * oylik kalit va oylik limit (Faza 0.5 / 2.1).
 */
import { describe, expect, it } from "vitest";
import {
  QUOTA_WARN_RATIO,
  isNearLimit,
  monthKey,
  monthlyLimit,
  quotaWarnText,
  resolveMonthlyLimit,
  usagePercent
} from "../src/modules/ai/ai.quota.pure";

describe("usagePercent", () => {
  it("ulushni butun foizda qaytaradi", () => {
    expect(usagePercent(0, 300)).toBe(0);
    expect(usagePercent(150, 300)).toBe(50);
    expect(usagePercent(299, 300)).toBe(100);
    expect(usagePercent(400, 300)).toBe(100);
  });

  it("limit 0 bo‘lsa — 100%", () => {
    expect(usagePercent(0, 0)).toBe(100);
  });
});

describe("isNearLimit", () => {
  it("80% da ogohlantiradi, 79% da yo‘q", () => {
    expect(QUOTA_WARN_RATIO).toBe(0.8);
    expect(isNearLimit(240, 300)).toBe(true);
    expect(isNearLimit(237, 300)).toBe(false);
  });

  it("limit 0 — ogohlantirish emas (alohida holat)", () => {
    expect(isNearLimit(5, 0)).toBe(false);
  });

  it("o‘z chegarasini berish mumkin", () => {
    expect(isNearLimit(5, 10, 0.5)).toBe(true);
  });
});

describe("quotaWarnText", () => {
  it("uch tilda matn beradi va qoldiqni ko‘rsatadi", () => {
    const uz = quotaWarnText("ask", 240, 300, "uz");
    const ru = quotaWarnText("ask", 240, 300, "ru");
    const en = quotaWarnText("ask", 240, 300, "en");
    expect(uz).toContain("240/300");
    expect(uz).toContain("60");
    expect(ru).toContain("240/300");
    expect(en.toLowerCase()).toContain("limit");
    expect(uz).not.toBe(ru);
  });

  it("tur nomi matnda ko‘rinadi", () => {
    expect(quotaWarnText("export", 8, 10, "uz")).toContain("eksport");
    expect(quotaWarnText("write", 24, 30, "ru")).toContain("действий");
  });

  it("chegaradan oshgan qiymat qirqiladi (qoldiq 0)", () => {
    const text = quotaWarnText("ask", 999, 300, "uz");
    expect(text).toContain("300/300");
    expect(text).toContain("Yana 0");
  });
});

describe("monthKey", () => {
  it("Toshkent bo‘yicha oy (YYYY-MM)", () => {
    /* 2026-03-01 20:00 UTC = 2026-03-02 01:00 Toshkent. */
    expect(monthKey(new Date("2026-03-01T20:00:00Z"))).toBe("2026-03");
    /* 2026-02-28 19:00 UTC = 2026-03-01 00:00 Toshkent — yangi oy. */
    expect(monthKey(new Date("2026-02-28T19:00:00Z"))).toBe("2026-03");
  });
});

describe("monthlyLimit / resolveMonthlyLimit", () => {
  it("kunlik × kunlar", () => {
    expect(monthlyLimit(300)).toBe(9000);
    expect(monthlyLimit(300, 26)).toBe(7800);
  });

  it("sozlamadagi qiymat ustuvor", () => {
    expect(resolveMonthlyLimit(300, 5000)).toBe(5000);
    expect(resolveMonthlyLimit(300, undefined)).toBe(9000);
    expect(resolveMonthlyLimit(300, "salom")).toBe(9000);
  });
});
