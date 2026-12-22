/**
 * Faza 2 sof mantiqlari: tarif koeffitsiyenti, oylik chegara,
 * kvota so‘rovlari va ikki kishilik tasdiqlash.
 */
import { describe, expect, it } from "vitest";
import {
  PLAN_FACTORS,
  planFactor,
  resolveMonthlyLimit,
  secondsUntilMonthEnd
} from "../src/modules/ai/ai.quota.pure";
import { planMultiplier, resolveLimits } from "../src/modules/ai/ai.limits";
import {
  REQUEST_TTL_DAYS,
  mapQuotaRequest,
  requestExpiry,
  requestSummary,
  statusLabel,
  validateQuotaRequest
} from "../src/modules/ai/ai.quota.requests.pure";
import { DUAL_APPROVAL_TOOLS, evaluateDual, needsDualApproval } from "../src/modules/ai/ai.dual.pure";

describe("planFactor / planMultiplier", () => {
  it("tarif koeffitsiyentlari bir xil", () => {
    for (const plan of Object.keys(PLAN_FACTORS)) {
      expect(planFactor(plan)).toBe(PLAN_FACTORS[plan]);
      expect(planMultiplier(plan)).toBe(PLAN_FACTORS[plan]);
    }
  });

  it("noma’lum yoki bo‘sh reja — 1", () => {
    expect(planFactor("gold")).toBe(1);
    expect(planFactor(null)).toBe(1);
  });

  it("resolveLimits tarifni hisobga oladi", () => {
    const basic = resolveLimits({ role: "agent" });
    const premium = resolveLimits({ role: "agent", plan: "premium" });
    expect(premium.ask).toBe(basic.ask * 4);
  });

  it("rol koeffitsiyenti saqlanadi", () => {
    expect(resolveLimits({ role: "admin", plan: "basic" }).ask).toBeGreaterThan(
      resolveLimits({ role: "agent", plan: "basic" }).ask
    );
  });
});

describe("secondsUntilMonthEnd / resolveMonthlyLimit", () => {
  it("oy oxirigacha kamida 60 soniya", () => {
    expect(secondsUntilMonthEnd(new Date("2026-12-31T18:59:59Z"))).toBeGreaterThanOrEqual(60);
    expect(secondsUntilMonthEnd(new Date("2026-12-01T00:00:00Z"))).toBeGreaterThan(20 * 86_400);
  });

  it("oylik chegara sozlama yoki kunlik×30", () => {
    expect(resolveMonthlyLimit(300, undefined)).toBe(9000);
    expect(resolveMonthlyLimit(300, 4000)).toBe(4000);
  });
});

describe("kvota so‘rovi validatsiyasi", () => {
  it("kattaroq chegara talab qilinadi", () => {
    expect(validateQuotaRequest({ kind: "ask", requestedLimit: 600, currentLimit: 300 })).toBeNull();
    expect(validateQuotaRequest({ kind: "ask", requestedLimit: 300, currentLimit: 300 })).toContain("katta");
    expect(validateQuotaRequest({ kind: "ask", requestedLimit: "salom", currentLimit: 300 })).toContain("son");
  });

  it("tur va yuqori chegara", () => {
    expect(validateQuotaRequest({ kind: "hack", requestedLimit: 600, currentLimit: 300 })).toContain("turi");
    expect(validateQuotaRequest({ kind: "ask", requestedLimit: 999999, currentLimit: 300 })).toContain("100000");
  });

  it("tasdiqlanganda 30 kun amal qiladi", () => {
    const now = new Date("2026-12-21T10:00:00Z");
    expect(requestExpiry(now).getTime() - now.getTime()).toBe(REQUEST_TTL_DAYS * 86_400_000);
  });

  it("qator shakli va matni", () => {
    const dto = mapQuotaRequest({
      id: 7,
      kind: "ask",
      current_limit: 300,
      requested_limit: 600,
      note: "oy oxiri",
      status: "pending",
      decided_by: null,
      decided_at: null,
      created_at: new Date("2026-12-21T10:00:00Z"),
      user: { id: 3, login: "aziz" }
    });
    expect(dto.requestedLimit).toBe(600);
    expect(statusLabel(dto.status)).toBe("Kutilmoqda");
    expect(requestSummary(dto)).toContain("aziz");
    expect(requestSummary(dto)).toContain("300 → 600");
  });
});

describe("ikki kishilik tasdiqlash", () => {
  it("yuqori ta’sirli tool’lar ro‘yxati", () => {
    expect(needsDualApproval("write.set_price")).toBe(true);
    expect(needsDualApproval("write.create_client")).toBe(false);
    expect(DUAL_APPROVAL_TOOLS.size).toBeGreaterThanOrEqual(3);
  });

  it("birinchi rozilik — kutilmoqda", () => {
    const decision = evaluateDual({ currentUserId: 10, firstApprover: null });
    expect(decision.state).toBe("pending");
    if (decision.state === "pending") expect(decision.firstApprover).toBe(10);
  });

  it("o‘zi ikkinchi marta tasdiqlay olmaydi", () => {
    expect(evaluateDual({ currentUserId: 10, firstApprover: 10 }).state).toBe("self");
  });

  it("boshqa xodim tasdiqlasa — bajariladi", () => {
    const decision = evaluateDual({ currentUserId: 11, firstApprover: 10 });
    expect(decision.state).toBe("ready");
    if (decision.state === "ready") {
      expect(decision.firstApprover).toBe(10);
      expect(decision.secondApprover).toBe(11);
    }
  });
});
