/** Pure — aniqlashtirish: tayyor javob variantlari (clarify). */
import { describe, expect, it } from "vitest";
import { answerForEmptyPlan, clarifyFor } from "../src/modules/ai/ai.answer";
import { AI_EXAMPLES } from "../src/modules/ai/ai.registry";

const CAPS = [
  {
    id: "sales.summary",
    kind: "read" as const,
    domain: "sales",
    title: "Savdo",
    description: "test",
    allowed: true
  }
];

describe("clarifyFor", () => {
  it("holat so‘ralsa → status variantlari", () => {
    const c = clarifyFor({ intent: "orders.list", missing: ["holat"] });
    expect(c).toBeDefined();
    const labels = c!.options.map((o) => o.label);
    expect(labels.join(" ")).toMatch(/Tasdiqlangan/);
    expect(c!.options.every((o) => o.value && o.label)).toBe(true);
    expect(c!.question).toMatch(/holat/i);
  });

  it("sana so‘ralsa → davr variantlari (Bugun / Shu hafta…)", () => {
    const c = clarifyFor({ intent: "sales.summary", missing: ["sana"] });
    const labels = c!.options.map((o) => o.label);
    expect(labels).toContain("Bugun");
    expect(labels).toContain("Shu hafta");
    expect(labels).toContain("Shu oy");
  });

  it("xodim so‘ralsa → xodim turlari", () => {
    const c = clarifyFor({ intent: "write.update_employee", missing: ["kimga"] });
    const labels = c!.options.map((o) => o.label);
    expect(labels.join(" ")).toMatch(/Sotuvchi/);
  });

  it("narx turi so‘ralsa → chakana / ulgurji / tannarx", () => {
    const c = clarifyFor({ intent: "write.set_price", missing: ["narx turi"] });
    const labels = c!.options.map((o) => o.label);
    expect(labels).toContain("Chakana");
    expect(labels).toContain("Ulgurji");
    expect(labels).toContain("Tannarx");
  });

  it("help → AI namunalari variant sifatida", () => {
    const c = clarifyFor({ intent: "help.capabilities", missing: [] });
    expect(c).toBeDefined();
    expect(c!.options.length).toBe(Math.min(5, AI_EXAMPLES.length));
    expect(c!.options[0]!.value).toBe(AI_EXAMPLES[0]!.question);
  });

  it("aniqlashtirish bo‘yicha ma’lum variant yo‘q → undefined (foydalanuvchi yozadi)", () => {
    const c = clarifyFor({ intent: "sales.by_product", missing: ["qaysi mahsulot"] });
    expect(c).toBeUndefined();
  });
});

describe("answerForEmptyPlan — clarify", () => {
  it("bo‘sh plan → clarify variantlari bilan", () => {
    const answer = answerForEmptyPlan({
      intent: "orders.list",
      missing: ["holat"],
      capabilities: CAPS,
      durationMs: 5
    });
    expect(answer.clarify).toBeDefined();
    expect(answer.clarify!.options.length).toBeGreaterThan(1);
    expect(answer.clarify!.question).toBeTruthy();
  });

  it("help → namuna variantlari", () => {
    const answer = answerForEmptyPlan({
      intent: "help.capabilities",
      missing: [],
      capabilities: CAPS,
      durationMs: 5
    });
    expect(answer.clarify?.options.length).toBeGreaterThan(2);
  });

  it("anilmagan mavzu (variant yo‘q) → clarify’siz", () => {
    const answer = answerForEmptyPlan({
      intent: "sales.by_product",
      missing: ["qaysi mahsulot"],
      capabilities: CAPS,
      durationMs: 5
    });
    expect(answer.clarify).toBeUndefined();
  });
});
