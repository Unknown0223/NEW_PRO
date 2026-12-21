/** Pure logic tests — AI ovozli buyruqlar (ASR normalizatsiyasi). */
import { describe, expect, it } from "vitest";
import {
  cyrillicToLatin,
  detectVoiceControl,
  detectWakeWord,
  normalizeVoiceCommand,
  normalizeVoiceTranscript,
  voiceLanguage,
  wordsToNumbers
} from "../src/modules/ai/ai.voice";
import { planFromQuestion } from "../src/modules/ai/ai.plan";

describe("cyrillicToLatin", () => {
  it("o‘zbek kirill harflarini lotinga o‘giradi", () => {
    expect(cyrillicToLatin("Савдо қил").toLowerCase()).toBe("savdo qil");
  });
  it("registrni saqlaydi", () => {
    expect(cyrillicToLatin("САВДО")).toBe("SAVDO");
  });
});

describe("wordsToNumbers", () => {
  it("«yuz ellik ming» → 150000", () => {
    expect(wordsToNumbers("yuz ellik ming")).toBe("150000");
  });
  it("«bir million ikki yuz ming» → 1200000", () => {
    expect(wordsToNumbers("bir million ikki yuz ming")).toBe("1200000");
  });
  it("«1,5 million» → 1500000", () => {
    expect(wordsToNumbers("1.5 million")).toBe("1500000");
  });
  it("son so‘zi bo‘lmasa — matn o‘zgarmaydi", () => {
    expect(wordsToNumbers("bugun savdo qancha")).toBe("bugun savdo qancha");
  });
});

describe("normalizeVoiceTranscript", () => {
  it("kirill + tinish belgilarini tozalaydi", () => {
    expect(normalizeVoiceTranscript("САЛЕК, бугун савдо қанча?")).toBe("salek bugun savdo qancha");
  });
  it("sonlarni raqamga aylantiradi", () => {
    expect(normalizeVoiceTranscript("narxini yuz ellik ming qil")).toBe("narxini 150000 qil");
  });
  it("to‘ldiruvchi so‘zlarni olib tashlaydi", () => {
    expect(normalizeVoiceTranscript("ee, ana, bugun savdo qancha, iltimos")).toBe(
      "bugun savdo qancha"
    );
  });
  it("bo‘sh matnda bo‘sh satr qaytaradi", () => {
    expect(normalizeVoiceTranscript("   ")).toBe("");
  });
  it("sanani buzmaydi", () => {
    expect(normalizeVoiceTranscript("21.12.2026 sanadagi qarz")).toContain("2026-12-21");
  });
});

describe("detectWakeWord", () => {
  it("«salec bugun savdo» — uyg‘otish so‘zini ajratadi", () => {
    const r = detectWakeWord("salec bugun savdo qancha");
    expect(r.found).toBe(true);
    expect(r.command).toBe("bugun savdo qancha");
    expect(r.wakeOnly).toBe(false);
  });
  it("«salec ai, qarzlar» — murojaatni olib tashlaydi", () => {
    const r = detectWakeWord("salec ai qarzlar");
    expect(r.command).toBe("qarzlar");
  });
  it("«sales arena» — ikki tokenli variant", () => {
    const r = detectWakeWord("sales arena bugun savdo");
    expect(r.found).toBe(true);
    expect(r.command).toBe("bugun savdo");
  });
  it("faqat nom aytilsa — wakeOnly", () => {
    const r = detectWakeWord("salec");
    expect(r.found).toBe(true);
    expect(r.wakeOnly).toBe(true);
  });
  it("nom yo‘q bo‘lsa — found: false", () => {
    const r = detectWakeWord("bugun savdo qancha");
    expect(r.found).toBe(false);
    expect(r.command).toBe("bugun savdo qancha");
  });
  it("ASR xatosi (salek) ham ushlanadi", () => {
    expect(detectWakeWord("salek ombor qoldig'i").found).toBe(true);
  });
});

describe("detectVoiceControl", () => {
  it("to‘xta → stop", () => {
    expect(detectVoiceControl("to'xta")).toBe("stop");
  });
  it("takrorla → repeat", () => {
    expect(detectVoiceControl("takrorla")).toBe("repeat");
  });
  it("bekor qil → cancel", () => {
    expect(detectVoiceControl("bekor qil")).toBe("cancel");
  });
  it("uzun ibora boshqaruv emas", () => {
    expect(detectVoiceControl("bekor qilingan buyurtmalar")).toBeUndefined();
  });
});

describe("normalizeVoiceCommand", () => {
  it("uyg‘otish so‘zi bilan to‘liq buyruq", () => {
    const r = normalizeVoiceCommand("Салэк, бугун savdo қанча?");
    expect(r.wakeWord).toBeTruthy();
    expect(r.command).toBe("bugun savdo qancha");
    expect(r.empty).toBe(false);
    expect(r.control).toBeUndefined();
  });
  it("faqat nom — wakeOnly, control yo‘q", () => {
    const r = normalizeVoiceCommand("salec");
    expect(r.wakeOnly).toBe(true);
    expect(r.empty).toBe(true);
  });
  it("boshqaruv buyrug‘i aniqlanadi", () => {
    const r = normalizeVoiceCommand("salec to'xta");
    expect(r.control).toBe("stop");
  });
  it("bo‘sh matn", () => {
    const r = normalizeVoiceCommand("");
    expect(r.empty).toBe(true);
    expect(r.wakeOnly).toBe(false);
  });
});

describe("voiceLanguage", () => {
  it("uz default", () => {
    expect(voiceLanguage()).toBe("uz-UZ");
  });
  it("ru", () => {
    expect(voiceLanguage("ru")).toBe("ru-RU");
  });
  it("en", () => {
    expect(voiceLanguage("en-US")).toBe("en-US");
  });
});

describe("ovozli buyruq → plan", () => {
  it("«vazifa ber … kimga …» write plan yasaydi", () => {
    const built = planFromQuestion("vazifa ber omborni tekshir kimga aziz", "2026-12-21");
    expect(built.write).toBe(true);
    expect(built.plan.calls[0]?.tool).toBe("write.create_task");
    expect(built.plan.calls[0]?.params.title).toBe("omborni tekshir");
    expect(built.plan.missing).toEqual([]);
  });

  it("«bugun savdo qancha» → sales.summary", () => {
    const built = planFromQuestion("bugun savdo qancha", "2026-12-21");
    expect(built.intent).toBe("sales.summary");
    expect(built.plan.calls.map((call) => call.tool)).toContain("sales.summary");
  });

  it("«diagramma» so‘zi trend intentini beradi", () => {
    expect(planFromQuestion("savdo diagrammasi", "2026-12-21").intent).toBe("sales.trend");
  });

  it("nom bilan aytilgan savol ham to‘g‘ri plan beradi", () => {
    const command = normalizeVoiceCommand("Salec, ombordagi qoldiq").command;
    const built = planFromQuestion(command, "2026-12-21");
    expect(built.plan.calls[0]?.tool).toBe("stock.balances");
  });
});
