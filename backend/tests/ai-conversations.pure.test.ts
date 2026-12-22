/**
 * Suhbatlar (sof): nom, validatsiya, guruhlash, xabar shakli.
 */
import { describe, expect, it } from "vitest";
import {
  LIST_LIMIT,
  MAX_MESSAGES,
  conversationTitle,
  groupOf,
  isRole,
  mapConversation,
  mapMessage,
  timeLabel,
  validateText
} from "../src/modules/ai/ai.conversations.pure";

describe("conversationTitle", () => {
  it("birinchi jumladan nom yasaydi, bosh harf bilan", () => {
    expect(conversationTitle("qancha savdo bo‘ldi? o‘tgan hafta")).toBe("Qancha savdo bo‘ldi");
    expect(conversationTitle("  ko‘p   bo‘shliq  ")).toBe("Ko‘p bo‘shliq");
  });

  it("bo‘sh savol — zaxira nom", () => {
    expect(conversationTitle("")).toBe("Yangi suhbat");
    expect(conversationTitle("   ")).toBe("Yangi suhbat");
  });

  it("60 belgidan uzun nom qisqartiriladi", () => {
    const title = conversationTitle("a".repeat(100));
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("validateText / isRole", () => {
  it("bo‘sh matn xato", () => {
    expect(validateText("  ")).toContain("bo‘sh");
    expect(validateText(null)).toContain("bo‘sh");
  });

  it("juda uzun matn xato", () => {
    expect(validateText("x".repeat(2001))).toContain("uzun");
    expect(validateText("salom")).toBeNull();
  });

  it("rol faqat user/assistant", () => {
    expect(isRole("user")).toBe(true);
    expect(isRole("assistant")).toBe(true);
    expect(isRole("system")).toBe(false);
  });
});

describe("mapConversation / mapMessage", () => {
  it("_count obyekt yoki son bo‘lishi mumkin", () => {
    const base = {
      id: 1,
      title: "Savdo",
      created_at: new Date("2026-12-20T08:00:00Z"),
      updated_at: new Date("2026-12-20T09:00:00Z")
    };
    expect(mapConversation({ ...base, _count: { messages: 4 } }).messages).toBe(4);
    expect(mapConversation({ ...base, _count: 7 }).messages).toBe(7);
    expect(mapConversation(base).messages).toBe(0);
  });

  it("xabar: noma’lum rol — assistant", () => {
    const dto = mapMessage({
      id: 5,
      role: "weird",
      text: "javob",
      created_at: new Date("2026-12-20T09:00:00Z")
    });
    expect(dto.role).toBe("assistant");
    expect(dto.answer).toBeUndefined();
  });
});

describe("groupOf / timeLabel", () => {
  const now = new Date("2026-12-21T12:00:00");

  it("bugun / kecha / 7 kun / oldingi", () => {
    expect(groupOf("2026-12-21T08:00:00", now)).toBe("Bugun");
    expect(groupOf("2026-12-20T08:00:00", now)).toBe("Kecha");
    expect(groupOf("2026-12-18T08:00:00", now)).toBe("Oxirgi 7 kun");
    expect(groupOf("2026-11-01T08:00:00", now)).toBe("Oldingi");
  });

  it("vaqt yorlig‘i", () => {
    expect(timeLabel("2026-12-21T11:59:30", now)).toBe("hozir");
    expect(timeLabel("2026-12-21T11:30:00", now)).toBe("30 daq");
    expect(timeLabel("2026-12-21T09:00:00", now)).toBe("3 soat");
    expect(timeLabel("2026-12-19T09:00:00", now)).toBe("2 kun");
  });
});

describe("konstantalar", () => {
  it("oqilona chegaralar", () => {
    expect(MAX_MESSAGES).toBeGreaterThan(100);
    expect(LIST_LIMIT).toBeGreaterThan(10);
  });
});
