/**
 * Faza 3 sof mantiqlari: kesh kaliti/qoidalari, sevimli so‘rovlar,
 * jamoa sarfi agregatsiyasi.
 */
import { describe, expect, it } from "vitest";
import {
  CACHE_TTL_SEC,
  cacheKey,
  callsSignature,
  isCacheable,
  normalizeQuestion,
  scopeSignature
} from "../src/modules/ai/ai.cache.pure";
import {
  FAVORITE_MAX,
  canAddFavorite,
  favoriteLabel,
  isDuplicate,
  mapFavorite,
  validateFavorite
} from "../src/modules/ai/ai.favorites.pure";
import { aggregateTeamUsage, topUser } from "../src/modules/ai/ai.team-usage.pure";

describe("kesh kaliti", () => {
  it("savol normallashtiriladi", () => {
    expect(normalizeQuestion("  Savdo   BO‘LDI?  ")).toBe("savdo bo'ldi?");
  });

  it("ruxsat imzosi tartibga bog‘liq emas", () => {
    expect(scopeSignature(["b", "a"], false)).toBe(scopeSignature(["a", "b"], false));
    expect(scopeSignature([], true)).toBe("all");
    expect(scopeSignature(["a"], false)).not.toBe(scopeSignature(["b"], false));
  });

  it("tool chaqiruvlari imzosi barqaror", () => {
    const a = callsSignature([{ tool: "sales.summary", params: { from: "2026-12-01", to: "2026-12-21" } }]);
    const b = callsSignature([{ tool: "sales.summary", params: { to: "2026-12-21", from: "2026-12-01" } }]);
    expect(a).toBe(b);
  });

  it("kalit tenant, kun va ruxsatni o‘z ichiga oladi", () => {
    const base = { tenantId: 5, day: "2026-12-21", scope: "10:abc", question: "savdo", calls: "x" };
    const key = cacheKey(base);
    expect(key).toContain(":5:2026-12-21:");
    expect(cacheKey({ ...base, tenantId: 6 })).not.toBe(key);
    expect(CACHE_TTL_SEC).toBeGreaterThan(0);
  });
});

describe("isCacheable", () => {
  it("faqat o‘qish + amalsiz + radsiz", () => {
    expect(
      isCacheable({ allRead: true, hasActions: false, hasExport: false, denied: 0, questionLength: 20 })
    ).toBe(true);
    expect(
      isCacheable({ allRead: false, hasActions: false, hasExport: false, denied: 0, questionLength: 20 })
    ).toBe(false);
    expect(
      isCacheable({ allRead: true, hasActions: true, hasExport: false, denied: 0, questionLength: 20 })
    ).toBe(false);
    expect(
      isCacheable({ allRead: true, hasActions: false, hasExport: false, denied: 1, questionLength: 20 })
    ).toBe(false);
    expect(
      isCacheable({ allRead: true, hasActions: false, hasExport: false, denied: 0, questionLength: 900 })
    ).toBe(false);
  });
});

describe("sevimli so‘rovlar", () => {
  it("savol validatsiyasi", () => {
    expect(validateFavorite("  ")).toContain("bo‘sh");
    expect(validateFavorite("x".repeat(501))).toContain("uzun");
    expect(validateFavorite("savdo hisoboti")).toBeNull();
  });

  it("yorliq savoldan yasaladi", () => {
    expect(favoriteLabel("  savdo   hisoboti  ")).toBe("savdo hisoboti");
    expect(favoriteLabel("x".repeat(100))).toHaveLength(43);
    expect(favoriteLabel("savdo", "Haftalik savdo")).toBe("Haftalik savdo");
  });

  it("takror qo‘shilmaydi va limit bor", () => {
    expect(isDuplicate([{ question: "savdo hisoboti" }], "  Savdo   hisoboti ")).toBe(true);
    expect(isDuplicate([], "yangi")).toBe(false);
    expect(canAddFavorite(FAVORITE_MAX)).toContain("chegarasi");
    expect(canAddFavorite(3)).toBeNull();
  });

  it("map shakli", () => {
    const dto = mapFavorite({
      id: 2,
      label: "Savdo",
      question: "savdo hisoboti",
      created_at: new Date("2026-12-21T10:00:00Z")
    });
    expect(dto.createdAt).toBe("2026-12-21T10:00:00.000Z");
  });
});

describe("jamoa sarfi", () => {
  const rows = [
    { actorId: 1, login: "aziz", action: "ai.ask", createdAt: "2026-12-20T08:00:00Z" },
    { actorId: 1, login: "aziz", action: "ai.ask", createdAt: "2026-12-20T09:00:00Z" },
    { actorId: 1, login: "aziz", action: "ai.confirm", createdAt: "2026-12-20T09:30:00Z" },
    { actorId: 2, login: "dilnoza", action: "ai.ask", createdAt: "2026-12-21T07:00:00Z" },
    { actorId: 2, login: "dilnoza", action: "ai.denied", createdAt: "2026-12-21T07:10:00Z" }
  ];

  it("umumiy va foydalanuvchi bo‘yicha sonlar", () => {
    const usage = aggregateTeamUsage(rows, {
      days: 7,
      now: new Date("2026-12-21T12:00:00Z")
    });
    expect(usage.totals).toEqual({ ask: 3, confirm: 1, export: 0, denied: 1 });
    expect(usage.activeUsers).toBe(2);
    expect(usage.users[0].login).toBe("aziz");
    expect(usage.users[0].share).toBe(60);
    expect(topUser(usage)?.id).toBe(1);
  });

  it("kunlik dinamika bo‘sh kunlarni ham ko‘rsatadi", () => {
    const usage = aggregateTeamUsage(rows, {
      days: 3,
      now: new Date("2026-12-21T12:00:00Z")
    });
    expect(usage.daily).toHaveLength(3);
    const last = usage.daily[usage.daily.length - 1];
    expect(last.date).toBe("2026-12-21");
    expect(last.ask).toBe(1);
  });

  it("login bo‘lmasa id yoki «tizim»", () => {
    const usage = aggregateTeamUsage(
      [
        { actorId: 9, login: null, action: "ai.ask", createdAt: "2026-12-21T08:00:00Z" },
        { actorId: null, login: null, action: "ai.ask", createdAt: "2026-12-21T08:05:00Z" }
      ],
      { days: 1, now: new Date("2026-12-21T12:00:00Z"), logins: new Map([[9, "hasan"]]) }
    );
    expect(usage.users.map((u) => u.login).sort()).toEqual(["hasan", "tizim"]);
  });
});
