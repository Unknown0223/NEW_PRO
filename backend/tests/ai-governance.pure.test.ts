/**
 * AI Assistant — boshqaruv qoidalari (pure testlar):
 * kunlik chegaralar, kvota holati, Toshkent kuni va tarix mapping.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIMITS,
  LIMIT_MAX,
  LIMIT_MIN,
  limitsForRole,
  limitsFromEnv,
  quotaMessage,
  quotaState,
  resolveLimits,
  sanitizeLimits,
  secondsUntilDayEnd,
  usageDayKey
} from "../src/modules/ai/ai.limits";
import { mapAiHistoryRows } from "../src/modules/ai/ai.history.map";

describe("limitsForRole", () => {
  it("admin eng ko‘p, agent eng kam chegara oladi", () => {
    const admin = limitsForRole("admin");
    const manager = limitsForRole("manager");
    const agent = limitsForRole("agent");
    expect(admin.ask).toBeGreaterThan(manager.ask);
    expect(manager.ask).toBeGreaterThan(agent.ask);
    expect(agent.ask).toBeGreaterThanOrEqual(5);
  });

  it("noma’lum rol — standart chegaralar", () => {
    expect(limitsForRole("kimdir")).toEqual(DEFAULT_LIMITS);
  });

  it("chegara hech qachon 5 dan past bo‘lmaydi", () => {
    for (const role of ["admin", "manager", "agent", "auditor", "unknown"]) {
      const limits = limitsForRole(role);
      for (const kind of ["ask", "write", "voice", "export"] as const) {
        expect(limits[kind], `${role}.${kind}`).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

describe("limitsFromEnv", () => {
  it("env faqat toraytiradi (kattalashtirmaydi)", () => {
    const base = limitsForRole("manager");
    /* Env bazani toraytiradi: 7 × manager koeffitsiyenti (2) = 14. */
    const narrowed = limitsForRole("manager", limitsFromEnv({ AI_DAILY_ASK_LIMIT: "7" }));
    expect(narrowed.ask).toBe(14);
    /* Env kattalashtira olmaydi — 300 × 2 = 600 da qoladi. */
    const widened = limitsForRole("manager", limitsFromEnv({ AI_DAILY_ASK_LIMIT: "999999" }));
    expect(widened.ask).toBe(base.ask);
  });

  it("noto‘g‘ri qiymat e’tiborsiz qoladi", () => {
    const base = limitsForRole("manager");
    const bad = limitsFromEnv({ AI_DAILY_ASK_LIMIT: "salom" });
    const negative = limitsFromEnv({ AI_DAILY_ASK_LIMIT: "-4" });
    expect(limitsForRole("manager", bad).ask).toBe(base.ask);
    expect(limitsForRole("manager", negative).ask).toBe(base.ask);
  });
});

describe("resolveLimits — tenant sozlamasi", () => {
  it("tenant qiymati standartdan ustun, rol koeffitsiyenti qo‘llanadi", () => {
    const agent = resolveLimits({ role: "agent", tenant: { ask: 100 } });
    expect(agent.ask).toBe(50);
    const manager = resolveLimits({ role: "manager", tenant: { ask: 100 } });
    expect(manager.ask).toBe(200);
  });

  it("env tenant qiymatini faqat toraytiradi", () => {
    const narrow = resolveLimits({
      role: "operator",
      tenant: { ask: 100 },
      env: { ask: 40 }
    });
    expect(narrow.ask).toBe(80); /* 40 × 2 */

    const wide = resolveLimits({
      role: "operator",
      tenant: { ask: 100 },
      env: { ask: 5000 }
    });
    expect(wide.ask).toBe(200); /* 100 × 2 — env kattalashtirmaydi */
  });

  it("tenant berilmasa — standart qiymatlar", () => {
    expect(resolveLimits({ role: "unknown" })).toEqual(DEFAULT_LIMITS);
  });

  it("chegara LIMIT_MIN..LIMIT_MAX oralig‘ida qoladi", () => {
    const tiny = resolveLimits({ role: "agent", tenant: { ask: 1 } });
    expect(tiny.ask).toBe(LIMIT_MIN);
    const huge = resolveLimits({ role: "admin", tenant: { ask: 100_000 } });
    expect(huge.ask).toBe(LIMIT_MAX);
  });
});

describe("sanitizeLimits", () => {
  it("faqat musbat butun sonlarni qabul qiladi", () => {
    expect(sanitizeLimits({ ask: "120", write: -5, voice: 0, export: 12.7 })).toEqual({
      ask: 120,
      export: 12
    });
  });

  it("noto‘g‘ri shakl — bo‘sh obyekt", () => {
    expect(sanitizeLimits(null)).toEqual({});
    expect(sanitizeLimits("salom")).toEqual({});
    expect(sanitizeLimits([1, 2, 3])).toEqual({});
  });
});

describe("usageDayKey", () => {
  it("Toshkent (UTC+5) kunini qaytaradi", () => {
    /* 2026-01-01 20:00 UTC = 2026-01-02 01:00 Toshkent. */
    expect(usageDayKey(new Date("2026-01-01T20:00:00Z"))).toBe("2026-01-02");
    expect(usageDayKey(new Date("2026-01-01T18:59:00Z"))).toBe("2026-01-01");
  });
});

describe("secondsUntilDayEnd", () => {
  it("mahalliy yarim tungacha soniya", () => {
    /* 2026-03-05 19:00 UTC = 2026-03-06 00:00 Toshkent → yangi kun, 24 soat. */
    expect(secondsUntilDayEnd(new Date("2026-03-05T19:00:00Z"))).toBe(24 * 3600);
    /* 12:00 Toshkent = 07:00 UTC → 12 soat qoldi. */
    expect(secondsUntilDayEnd(new Date("2026-03-05T07:00:00Z"))).toBe(12 * 3600);
  });

  it("hech qachon manfiy emas", () => {
    expect(secondsUntilDayEnd(new Date("2026-03-05T18:59:59Z"))).toBeGreaterThan(0);
  });
});

describe("quotaState", () => {
  it("sarf va qoldiqni hisoblaydi", () => {
    const state = quotaState("ask", 12, 300, new Date("2026-03-05T07:00:00Z"));
    expect(state).toMatchObject({
      kind: "ask",
      used: 12,
      limit: 300,
      remaining: 288,
      allowed: true
    });
  });

  it("chegara tugaganda `allowed` false bo‘ladi", () => {
    expect(quotaState("ask", 301, 300).allowed).toBe(false);
    expect(quotaState("ask", 300, 300).allowed).toBe(true);
  });

  it("manfiy sarf 0 ga keltiriladi", () => {
    expect(quotaState("write", -5, 60).used).toBe(0);
  });
});

describe("quotaMessage", () => {
  it("uch tilda chegara matni beradi", () => {
    const uz = quotaMessage("ask", 300, "uz");
    const ru = quotaMessage("ask", 300, "ru");
    const en = quotaMessage("ask", 300, "en");
    expect(uz).toContain("300");
    expect(ru).toContain("300");
    expect(en).toContain("300");
    expect(uz).not.toBe(ru);
    expect(ru).not.toBe(en);
  });

  it("har bir tur uchun matn bor", () => {
    for (const kind of ["ask", "write", "voice", "export"] as const) {
      expect(quotaMessage(kind, 10, "uz").length).toBeGreaterThan(20);
    }
  });
});

describe("mapAiHistoryRows", () => {
  const rows = [
    {
      id: 1,
      action: "ai.ask",
      payload: {
        question: "Bugun savdo qancha?",
        intent: "sales.summary",
        tools: ["sales.summary"],
        rows: 12
      },
      actor_user_id: 7,
      actor_login: "aziz",
      created_at: "2026-03-05T10:00:00.000Z"
    },
    {
      id: 2,
      action: "ai.confirm",
      payload: { status: "ok", tools: ["write.set_price"], voice: true },
      actor_user_id: 7,
      actor_login: "aziz",
      created_at: "2026-03-05T10:05:00.000Z"
    }
  ];

  it("savol, tool va akkauntni ko‘rsatadi", () => {
    const [ask, confirm] = mapAiHistoryRows(rows);
    expect(ask.label).toBe("Savol");
    expect(ask.question).toBe("Bugun savdo qancha?");
    expect(ask.tools).toEqual(["sales.summary"]);
    expect(ask.rows).toBe(12);
    expect(ask.actor).toEqual({ id: 7, login: "aziz" });
    expect(confirm.label).toBe("Tasdiqlandi");
    expect(confirm.voice).toBe(true);
  });

  it("noma’lum amal `other` bo‘ladi, savol qisqartiriladi", () => {
    const [item] = mapAiHistoryRows([
      {
        id: 3,
        action: "ai.something",
        payload: { question: "x".repeat(300) },
        actor_user_id: null,
        actor_login: null,
        created_at: "2026-03-05T10:00:00.000Z"
      }
    ]);
    expect(item.action).toBe("other");
    expect(item.question?.length).toBeLessThanOrEqual(160);
    expect(item.actor).toEqual({ id: null, login: null });
  });
});
