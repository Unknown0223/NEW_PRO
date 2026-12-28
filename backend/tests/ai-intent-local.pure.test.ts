/** Pure — Phase 3 lokal intent model + understand() seam. */
import { describe, expect, it } from "vitest";
import { ALL_INTENT_NAMES } from "../src/modules/ai/ai.intent";
import { predictLocalIntent } from "../src/modules/ai/ai.intent.model";
import { planFromQuestion } from "../src/modules/ai/ai.plan";
import { understand } from "../src/modules/ai/ai.understand";
import { loadHeldoutRows } from "../src/modules/ai/ai.intent.dataset";

const TODAY = "2026-12-18";

const PHASE2: Array<[string, string]> = [
  ["Filial bo'yicha statistika", "branch.stats"],
  ["Tabel shu oy", "tabel.list"],
  ["Ombor aylanishi", "inventory.turnover"],
  ["Moliya holati", "dashboard.finance"],
  ["Qarzdorlar", "finance.receivables"],
  ["Bugungi savdo", "sales.summary"]
];

describe("understand — Phase 2 namunalar saqlanadi", () => {
  it.each(PHASE2)("%s → %s", (q, intent) => {
    const u = understand(q, { today: TODAY });
    expect(u.intent).toBe(intent);
    expect(["rules", "local"]).toContain(u.source);
    expect(u.locale).toBe("uz");
    expect(planFromQuestion(q, TODAY).intent).toBe(intent);
  });
});

describe("lokal model — qoidalar ojiz bo‘lsa yordam", () => {
  it("qoidalar 0 ball: «Bugun qancha pul tushdi?» savdo", () => {
    const u = understand("Bugun qancha pul tushdi?", { today: TODAY });
    expect(u.intent).toBe("sales.summary");
    expect(u.source).toBe("local");
    expect(u.locale).toBe("uz");
  });

  it("qoidalar 0 ball: «Kimlar hali pulini bermagan?» qarz", () => {
    expect(understand("Kimlar hali pulini bermagan?", { today: TODAY }).intent).toBe("finance.receivables");
  });

  it("noma’lum savol help qoladi", () => {
    const u = understand("ertaga ob-havo qanday bo'ladi?", { today: TODAY });
    expect(u.intent).toBe("help.capabilities");
  });

  it("model faqat katalog intentini qaytaradi", () => {
    const pred = predictLocalIntent("omborda nima qolgan");
    expect(pred).not.toBeNull();
    expect(ALL_INTENT_NAMES).toContain(pred!.intent);
    expect(pred!.confidence).toBeGreaterThan(0);
    expect(pred!.confidence).toBeLessThanOrEqual(1);
  });

  it("kalitsiz yo‘l ishlaydi (LLM shart emas)", () => {
    const u = understand("Davomatni ko'rsat", { today: TODAY });
    expect(u.intent).toBe("tabel.list");
    expect(["rules", "local"]).toContain(u.source);
  });
});

describe("held-out — understand aniqligi", () => {
  it("haqiqiy held-out da ≥90%", () => {
    const rows = loadHeldoutRows();
    let ok = 0;
    for (const row of rows) {
      if (understand(row.q, { today: TODAY }).intent === row.intent) ok += 1;
    }
    const acc = ok / rows.length;
    expect(acc).toBeGreaterThanOrEqual(0.9);
  });
});
