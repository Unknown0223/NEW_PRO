/**
 * Kvota paneli formati (sof): til, yorliqlar, ohang, sanoq.
 */
import { describe, expect, it } from "vitest";
import {
  detectLang,
  quotaCounter,
  quotaHistoryLabel,
  quotaKindLabel,
  quotaResetNote,
  quotaTone
} from "@/components/assistant/quota-format.pure";

describe("detectLang", () => {
  it("ru va uz ni ajratadi", () => {
    expect(detectLang("ru-RU")).toBe("ru");
    expect(detectLang("ru")).toBe("ru");
    expect(detectLang("uz-UZ")).toBe("uz");
    expect(detectLang(undefined)).toBe("uz");
  });
});

describe("quotaKindLabel", () => {
  it("to‘rt tur uchun ikki tilda yorliq", () => {
    expect(quotaKindLabel("ask", "uz")).toBe("Savollar");
    expect(quotaKindLabel("ask", "ru")).toBe("Вопросы");
    expect(quotaKindLabel("export", "ru")).toBe("Выгрузки");
  });
});

describe("quotaResetNote / quotaHistoryLabel", () => {
  it("tilga mos izoh", () => {
    expect(quotaResetNote("uz")).toContain("00:00");
    expect(quotaResetNote("ru")).toContain("00:00");
  });

  it("jurnal yorlig‘i ruxsatga qarab", () => {
    expect(quotaHistoryLabel(true, "uz")).toBe("Butun jurnal");
    expect(quotaHistoryLabel(false, "uz")).toBe("Mening tarixim");
    expect(quotaHistoryLabel(false, "ru")).toBe("Моя история");
  });
});

describe("quotaCounter", () => {
  it("ishlatildi/limit", () => {
    expect(quotaCounter(42, 300)).toBe("42/300");
    expect(quotaCounter(-5, 10)).toBe("0/10");
    expect(quotaCounter(1.7, 10.2)).toBe("1/10");
  });
});

describe("quotaTone", () => {
  it("to‘lgan / yaqin / normal", () => {
    expect(quotaTone(300, 300)).toBe("full");
    expect(quotaTone(260, 300)).toBe("near");
    expect(quotaTone(10, 300)).toBe("ok");
    expect(quotaTone(0, 0)).toBe("ok");
  });
});
