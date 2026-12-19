import { describe, expect, it } from "vitest";
import { filterAssistantPrompts } from "@/components/assistant/prompt-access";
import { CAPABILITIES, QUICK_PROMPTS, SECTION_ACCESS } from "@/components/assistant/prompts";

const chatOnlyCaps = [
  { id: "stock.balances", allowed: false },
  { id: "sales.summary", allowed: false },
  { id: "finance.receivables", allowed: false },
  { id: "write.set_price", allowed: false }
];

const stockCaps = [
  { id: "stock.balances", allowed: true },
  { id: "sales.summary", allowed: false },
  { id: "write.set_price", allowed: false }
];

describe("filterAssistantPrompts", () => {
  it("faqat chat: ombor va narx shablonlari yashirin", () => {
    const prompts = filterAssistantPrompts(QUICK_PROMPTS, chatOnlyCaps);
    const blob = prompts.map((p) => p.text).join(" | ");
    expect(blob).not.toMatch(/ombor/i);
    expect(blob).not.toMatch(/narxini/i);
    expect(blob).not.toMatch(/qarzdor/i);
  });

  it("ombor ruxsati bor: qoldiq shabloni qoladi, narx yo‘q", () => {
    const prompts = filterAssistantPrompts(QUICK_PROMPTS, stockCaps);
    expect(prompts.some((p) => /ombor/i.test(p.text))).toBe(true);
    expect(prompts.some((p) => /narxini/i.test(p.text))).toBe(false);
  });

  it("capabilities kelmasa (admin kutiladi) shablonlar qoladi", () => {
    expect(filterAssistantPrompts(QUICK_PROMPTS, null).length).toBe(QUICK_PROMPTS.length);
  });

  it("o‘ng panel kartalari ham filtrlanadi", () => {
    const cards = filterAssistantPrompts(
      CAPABILITIES.map((c) => ({ ...c, text: c.question })),
      chatOnlyCaps
    );
    expect(cards.some((c) => /narxini/i.test(c.text))).toBe(false);
    const sections = filterAssistantPrompts(
      SECTION_ACCESS.map((s) => ({ ...s, text: s.question })),
      chatOnlyCaps
    );
    expect(sections.some((s) => /ombor/i.test(s.question))).toBe(false);
  });
});
