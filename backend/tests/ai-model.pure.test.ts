/** Pure logic tests — lokal intent modeli (JSON softmax, no DB, no network). */
import { describe, it, expect } from "vitest";
import {
  loadIntentModel,
  modelThreshold,
  predictIntent,
  resetIntentModelCache
} from "../src/modules/ai/ai.model";
import { detectIntent, ALL_INTENT_NAMES } from "../src/modules/ai/ai.intent";

describe("intent model — yuklash", () => {
  it("model fayli yuklanadi va to‘liq", () => {
    resetIntentModelCache();
    const model = loadIntentModel();
    expect(model).not.toBeNull();
    expect(model!.classes.length).toBeGreaterThanOrEqual(40);
    expect(model!.vocab.length).toBeGreaterThan(1000);
    expect(model!.weights.length).toBe(model!.classes.length);
    expect(model!.threshold).toBeGreaterThan(0);
    expect(model!.threshold).toBeLessThanOrEqual(1);
  });

  it("barcha classlar ALL_INTENT_NAMES ichida", () => {
    const model = loadIntentModel()!;
    for (const cls of model.classes) {
      expect(ALL_INTENT_NAMES).toContain(cls);
    }
  });

  it("threshold ≥ 0.4 (past ishonch → rules fallback)", () => {
    expect(modelThreshold()).toBeGreaterThanOrEqual(0.4);
  });
});

describe("intent model — predict", () => {
  const cases: Array<[string, string]> = [
    ["bugun savdo qancha bo‘ldi", "sales.summary"],
    ["ombordagi qoldiq", "stock.balances"],
    ["mijozlar ro‘yxati", "clients.list"],
    ["ish haqi shu oy", "payroll.list"],
    ["salom", "help.capabilities"],
    ["nima qila olasan", "help.capabilities"],
    ["yangi agent qo‘sh: Aziz", "write.create_employee"],
    ["vazifa: skladga ombor kelganini tekshir", "write.create_task"],
    ["buyurtma #42 tafsilotlari", "orders.detail"],
    ["to‘lovlar ro‘yxati", "payments.list"]
  ];

  it.each(cases)("%s → %s", (q, expected) => {
    const pred = predictIntent(q);
    expect(pred).not.toBeNull();
    expect(pred!.intent).toBe(expected);
    expect(pred!.confidence).toBeGreaterThanOrEqual(modelThreshold());
  });

  it("typo’li savol ham aniqlanadi", () => {
    const pred = predictIntent("ombordagi qoldiqni ko'rsat");
    expect(pred).not.toBeNull();
    expect(["stock.balances", "inventory.turnover"]).toContain(pred!.intent);
  });

  it("bo‘sh / qisqa matn → null (rules fallback)", () => {
    expect(predictIntent("")).toBeNull();
    expect(predictIntent("a")).toBeNull();
  });
});

describe("detectIntent — model → rules fallback", () => {
  it("model ishonchli bo‘lsa source=model", () => {
    const m = detectIntent("bugun savdo qancha bo‘ldi");
    expect(m.source).toBe("model");
    expect(m.intent).toBe("sales.summary");
    expect(m.score).toBeGreaterThan(45);
  });

  it("model ishonchi past bo‘lsa source=rules", () => {
    // Noyob, o‘qilmagan matn — model past confidence, rules ishlaydi
    const m = detectIntent("qqqqq");
    expect(["rules"]).toContain(m.source);
    expect(m.intent).toBeDefined();
  });

  it("AI_MODEL_ENABLED=0 → faqat rules", () => {
    const saved = process.env.AI_MODEL_ENABLED;
    process.env.AI_MODEL_ENABLED = "0";
    resetIntentModelCache();
    expect(predictIntent("ombordagi qoldiq")).toBeNull();
    const m = detectIntent("ombordagi qoldiq");
    expect(m.source).toBe("rules");
    expect(m.intent).toBe("stock.balances");
    if (saved === undefined) delete process.env.AI_MODEL_ENABLED;
    else process.env.AI_MODEL_ENABLED = saved;
    resetIntentModelCache();
  });
});
