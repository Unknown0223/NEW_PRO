/** Pure — Phase 2 understand() seam: intent/slots/locale, qoidalar default. */
import { describe, expect, it } from "vitest";
import { detectIntent } from "../src/modules/ai/ai.intent";
import { planFromQuestion } from "../src/modules/ai/ai.plan";
import { understand } from "../src/modules/ai/ai.understand";

const TODAY = "2026-12-18";

const UZ_SAMPLES: Array<[string, string]> = [
  ["Filial bo'yicha statistika", "branch.stats"],
  ["Tabel shu oy", "tabel.list"],
  ["Ombor aylanishi", "inventory.turnover"],
  ["Moliya holati", "dashboard.finance"],
  ["Bugungi savdo", "sales.summary"],
  ["Qarzdorlar", "finance.receivables"],
  ["Shu oy savdo qancha?", "sales.summary"]
];

describe("understand — o‘zbek namunalar bugungi intent bilan bir xil", () => {
  it.each(UZ_SAMPLES)("%s → %s", (q, intent) => {
    const u = understand(q, { today: TODAY });
    expect(u.intent).toBe(intent);
    expect(detectIntent(q).intent).toBe(intent);
    expect(["rules", "local"]).toContain(u.source);
    expect(u.locale).toBe("uz");
    expect(planFromQuestion(q, TODAY).intent).toBe(intent);
  });
});

describe("understand — til", () => {
  it("aniq ruscha savol → ru", () => {
    const u = understand("продажи сегодня", { today: TODAY });
    expect(u.locale).toBe("ru");
    expect(u.intent).toBe("sales.summary");
  });
  it("hint locale ustun", () => {
    expect(understand("salom", { locale: "ru" }).locale).toBe("ru");
  });
});

describe("understand — slotlar", () => {
  it("Tabel shu oy → oy slotlari", () => {
    const u = understand("Tabel shu oy", { today: TODAY });
    expect(u.slots.from).toBe("2026-12-01");
    expect(u.slots.to).toBe(TODAY);
  });
  it("LLM kalitisiz ishlaydi (faqat qoidalar)", () => {
    const u = understand("Ombor aylanishi", { today: TODAY });
    expect(["rules", "local"]).toContain(u.source);
    expect(u.slots.raw).toBeTruthy();
  });
});
