/**
 * «Sozlamalar → AI yordamchi → Kunlik chegaralar» formasi (sof mantiq).
 */
import { describe, expect, it } from "vitest";
import {
  draftFromLimits,
  limitError,
  limitsDirty,
  limitsFromDraft,
  type AiLimitsBlock
} from "@/components/settings/ai-limits-form.pure";

function block(overrides: Partial<AiLimitsBlock["overrides"]> = {}): AiLimitsBlock {
  return {
    overrides,
    hasOverrides: Object.keys(overrides).length > 0,
    defaults: { ask: 300, write: 60, voice: 200, export: 40 },
    effective: {
      agent: { ask: 150, write: 30, voice: 100, export: 20 },
      manager: { ask: 600, write: 120, voice: 400, export: 80 },
      admin: { ask: 9000, write: 1800, voice: 6000, export: 1200 }
    },
    min: 5,
    max: 100_000,
    resetAt: "har kuni 00:00 (Asia/Tashkent)"
  };
}

describe("draftFromLimits", () => {
  it("override’larni matnga aylantiradi, qolgani bo‘sh", () => {
    const draft = draftFromLimits(block({ ask: 400 }));
    expect(draft).toEqual({ ask: "400", write: "", voice: "", export: "" });
  });

  it("blok yo‘q bo‘lsa — hammasi bo‘sh (standart)", () => {
    expect(draftFromLimits(undefined)).toEqual({ ask: "", write: "", voice: "", export: "" });
  });
});

describe("limitsFromDraft", () => {
  it("bo‘sh maydonlar tashlab yuboriladi", () => {
    expect(limitsFromDraft({ ask: "400", write: "", voice: "", export: "" }, block())).toEqual({
      ask: 400
    });
  });

  it("hammasi bo‘sh — null (standartga qaytarish)", () => {
    expect(limitsFromDraft({ ask: "", write: "", voice: "", export: "" }, block())).toBeNull();
  });

  it("chegaradan tashqari qiymat qirqiladi", () => {
    expect(limitsFromDraft({ ask: "1", write: "", voice: "", export: "" }, block())).toEqual({
      ask: 5
    });
    expect(limitsFromDraft({ ask: "999999", write: "", voice: "", export: "" }, block())).toEqual({
      ask: 100_000
    });
  });
});

describe("limitError", () => {
  it("bo‘sh yoki to‘g‘ri qiymat — xato yo‘q", () => {
    expect(limitError("", block())).toBeNull();
    expect(limitError("120", block())).toBeNull();
  });

  it("juda kichik/katta qiymat — xato matni", () => {
    expect(limitError("1", block())).toContain("5");
    expect(limitError("200000", block())).toContain("100000");
  });
});

describe("limitsDirty", () => {
  it("o‘zgarmagan draft — dirty emas", () => {
    const limits = block({ ask: 400 });
    expect(limitsDirty(draftFromLimits(limits), limits)).toBe(false);
  });

  it("o‘zgargan draft — dirty", () => {
    const limits = block({ ask: 400 });
    const draft = { ...draftFromLimits(limits), write: "90" };
    expect(limitsDirty(draft, limits)).toBe(true);
  });
});
