/** Ovozli buyruq parseri — o'zbekcha buyruqlar → amal. */
import { describe, expect, it } from "vitest";
import { parseVoiceCommand, commandHint, stripWakeWord } from "@/lib/asr/voice-commands";

describe("parseVoiceCommand — navigatsiya", () => {
  it("«Buyurtmalar» → /orders", () => {
    const cmd = parseVoiceCommand("Buyurtmalar");
    expect(cmd).toEqual({ kind: "navigate", path: "/orders", label: "Buyurtmalar" });
  });

  it("«Och moliya» → /finance (och prefiksi bilan)", () => {
    const cmd = parseVoiceCommand("Och moliya");
    expect(cmd?.kind).toBe("navigate");
    if (cmd?.kind === "navigate") expect(cmd.path).toBe("/finance");
  });

  it("«Mijozlar sahifasi» → /clients", () => {
    const cmd = parseVoiceCommand("Mijozlar sahifasi");
    if (cmd?.kind === "navigate") expect(cmd.path).toBe("/clients");
    else throw new Error(`navigate emas: ${JSON.stringify(cmd)}`);
  });

  it("«AI yordamchini och» → /assistant", () => {
    const cmd = parseVoiceCommand("AI yordamchini och");
    if (cmd?.kind === "navigate") expect(cmd.path).toBe("/assistant");
    else throw new Error(`navigate emas: ${JSON.stringify(cmd)}`);
  });

  it("«sozlamalar» → /settings (kichik harf)", () => {
    const cmd = parseVoiceCommand("sozlamalar");
    if (cmd?.kind === "navigate") expect(cmd.path).toBe("/settings");
    else throw new Error(`navigate emas`);
  });

  it("«o'tkazmalar» apostrofisiz ham ishlaydi", () => {
    const cmd = parseVoiceCommand("bank o'tkazmalari");
    if (cmd?.kind === "navigate") expect(cmd.path).toBe("/bank-transfers");
    else throw new Error(`navigate emas`);
  });

  it("«qaytarishlar» → /returns", () => {
    const cmd = parseVoiceCommand("Qaytarishlarni ko'rsat");
    if (cmd?.kind === "navigate") expect(cmd.path).toBe("/returns");
    else throw new Error(`navigate emas`);
  });
});

describe("parseVoiceCommand — amallar", () => {
  it("«yangi suhbat» → new-chat", () => {
    const cmd = parseVoiceCommand("yangi suhbat");
    expect(cmd?.kind).toBe("action");
    if (cmd?.kind === "action") expect(cmd.action).toBe("new-chat");
  });

  it("«orqaga» → back", () => {
    const cmd = parseVoiceCommand("orqaga");
    if (cmd?.kind === "action") expect(cmd.action).toBe("back");
    else throw new Error(`action emas`);
  });

  it("«yuklab olish» → export", () => {
    const cmd = parseVoiceCommand("yuklab olish");
    if (cmd?.kind === "action") expect(cmd.action).toBe("export");
    else throw new Error(`action emas`);
  });

  it("«to'xtatish» → stop (to'g'ri apostrof)", () => {
    const cmd = parseVoiceCommand("to'xtatish");
    if (cmd?.kind === "action") expect(cmd.action).toBe("stop");
    else throw new Error(`action emas`);
  });

  it("«toxtat» (apostrofsiz) → stop", () => {
    const cmd = parseVoiceCommand("toxtat");
    if (cmd?.kind === "action") expect(cmd.action).toBe("stop");
    else throw new Error(`action emas`);
  });
});

describe("parseVoiceCommand — AI fallback", () => {
  it("savol → ask-ai (matn saqlanadi)", () => {
    const cmd = parseVoiceCommand("Bugun savdo qancha bo'ldi?");
    expect(cmd?.kind).toBe("ask-ai");
    if (cmd?.kind === "ask-ai") expect(cmd.text).toBe("Bugun savdo qancha bo'ldi?");
  });

  it("bo'sh matn → null", () => {
    expect(parseVoiceCommand("   ")).toBeNull();
  });

  it("chat ichida «suhbat» navigatsiya emas, ask-ai bo'ladi", () => {
    const cmd = parseVoiceCommand("suhbat", { inChat: true });
    expect(cmd?.kind).toBe("ask-ai");
  });
});

describe("commandHint", () => {
  it("navigate → strelka", () => {
    const cmd = parseVoiceCommand("Buyurtmalar");
    expect(commandHint(cmd)).toContain("Buyurtmalar");
  });

  it("null → eshitmoqda", () => {
    expect(commandHint(null)).toBe("Eshitmoqda…");
  });
});

describe("stripWakeWord — uy so‘zi («Salec»)", () => {
  const strip = (s: string) => stripWakeWord(s).command;
  const woke = (s: string) => stripWakeWord(s).woke;

  it("«Salec, buyurtmalar» → «buyurtmalar»", () => {
    expect(strip("Salec, buyurtmalar")).toBe("buyurtmalar");
    expect(woke("Salec, buyurtmalar")).toBe(true);
  });

  it("«salec buyurtmalar» (vergulsiz) → «buyurtmalar»", () => {
    expect(strip("salec buyurtmalar").trim()).toBe("buyurtmalar");
  });

  it("faqat «Salec» → bo‘sh matn (woke=true)", () => {
    expect(strip("Salec")).toBe("");
    expect(woke("Salec")).toBe(true);
  });

  it("«salom salec, moliya» → «moliya»", () => {
    expect(strip("salom salec, moliya").trim()).toBe("moliya");
  });

  it("uy so‘zi bo‘lmasa — matn o‘zgarmaydi", () => {
    expect(strip("Buyurtmalar")).toBe("Buyurtmalar");
    expect(woke("Buyurtmalar")).toBe(false);
  });

  it("ortiqcha bo‘shliqlar tozalanadi", () => {
    expect(strip("Salec,   ombor").trim()).toBe("ombor");
  });
});
