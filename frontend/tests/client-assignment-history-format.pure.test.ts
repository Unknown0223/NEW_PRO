import { describe, expect, it } from "vitest";
import {
  chipTime,
  fullTime,
  sourceTone,
  splitChips
} from "@/lib/client-assignment-history-format.pure";

describe("chipTime (Toshkent vaqti)", () => {
  const now = new Date("2026-12-22T10:00:00Z");

  it("bugungi o'zgarish — faqat soat:daqiqa", () => {
    expect(chipTime("2026-12-22T09:32:10Z", now)).toBe("14:32");
  });

  it("UTC bo'yicha kecha, Toshkentda bugun — baribir faqat vaqt", () => {
    expect(chipTime("2026-12-21T20:05:00Z", now)).toBe("01:05");
  });

  it("shu yilning boshqa kuni — kun.oy vaqt", () => {
    expect(chipTime("2026-12-03T04:07:00Z", now)).toBe("03.12 09:07");
  });

  it("boshqa yil — qisqa yil bilan", () => {
    expect(chipTime("2025-01-09T00:00:00Z", now)).toBe("09.01.25 05:00");
  });

  it("noto'g'ri sana — chiziqcha", () => {
    expect(chipTime("bad", now)).toBe("—");
  });
});

describe("fullTime", () => {
  it("to'liq sana va soniya bilan", () => {
    expect(fullTime("2026-12-22T09:32:10Z")).toBe("22.12.2026 14:32:10");
  });
});

describe("sourceTone", () => {
  it("har bir manbaning o'z rangi bor, noma'lum — kulrang", () => {
    const tones = ["group_processing", "card", "import", "restore", "other"].map(sourceTone);
    expect(new Set(tones).size).toBe(5);
    expect(sourceTone("nope")).toBe(sourceTone("other"));
  });
});

describe("splitChips", () => {
  it("limitdan oshganini «+N» ga yig'adi (server yashirganlari ham)", () => {
    expect(splitChips([1, 2, 3, 4, 5], 3, 2)).toEqual({ shown: [1, 2, 3], hidden: 4 });
  });

  it("limit ichida — yashirin yo'q", () => {
    expect(splitChips([1, 2], 6, 0)).toEqual({ shown: [1, 2], hidden: 0 });
  });
});
