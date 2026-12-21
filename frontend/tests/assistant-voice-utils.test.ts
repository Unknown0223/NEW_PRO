import { describe, expect, it } from "vitest";
import {
  VOICE_WAKE_WORDS,
  chunkSpeech,
  detectLocalControl,
  detectTextLang,
  extractVoiceCommand,
  isCancelUtterance,
  isConfirmUtterance,
  normalizeVoiceText,
  pickVoice
} from "../components/assistant/voice/voice-utils";

describe("extractVoiceCommand", () => {
  it("uyg‘otish so‘zi va buyruqni ajratadi", () => {
    const result = extractVoiceCommand("Salec, bugun savdo qancha?");
    expect(result.wake).toBe(true);
    expect(result.command).toBe("bugun savdo qancha");
    expect(result.wakeOnly).toBe(false);
  });

  it("kirill variantini ham taniydi", () => {
    const result = extractVoiceCommand("Салек, бугун савдо қанча?");
    expect(result.wake).toBe(true);
    expect(result.command).toContain("бугун");
  });

  it("bitta harf xatosini kechiradi", () => {
    expect(extractVoiceCommand("salecc ombor qoldig'i").wake).toBe(true);
  });

  it("ikki tokenli «sales arena»", () => {
    const result = extractVoiceCommand("sales arena bugun savdo");
    expect(result.wake).toBe(true);
    expect(result.command).toBe("bugun savdo");
  });

  it("faqat nom aytilsa — wakeOnly", () => {
    const result = extractVoiceCommand("Salec");
    expect(result.wake).toBe(true);
    expect(result.wakeOnly).toBe(true);
  });

  it("nom aytilmasa — wake false, buyruq to‘liq qoladi", () => {
    const result = extractVoiceCommand("Bugun savdo qancha?");
    expect(result.wake).toBe(false);
    expect(result.command).toBe("bugun savdo qancha");
  });

  it("«ai» murojaati olib tashlanadi", () => {
    expect(extractVoiceCommand("Salec AI, qarzdorlar").command).toBe("qarzdorlar");
  });

  it("uyg‘otish so‘zlari ro‘yxati bo‘sh emas", () => {
    expect(VOICE_WAKE_WORDS.length).toBeGreaterThan(5);
  });
});

describe("normalizeVoiceText", () => {
  it("apostrof va bo‘shliqlarni normallashtiradi", () => {
    expect(normalizeVoiceText("  To‘lov   QARZ  ")).toBe("to'lov qarz");
  });
});

describe("detectLocalControl", () => {
  it("to‘xta", () => {
    expect(detectLocalControl("To‘xta")).toBe("stop");
  });
  it("takrorla", () => {
    expect(detectLocalControl("Takrorla")).toBe("repeat");
  });
  it("kirill «стоп»", () => {
    expect(detectLocalControl("Стоп")).toBe("stop");
  });
  it("yangi suhbat", () => {
    expect(detectLocalControl("Yangi suhbat")).toBe("new");
  });
  it("uzun ibora boshqaruv emas", () => {
    expect(detectLocalControl("bekor qilingan buyurtmalar ro'yxati")).toBeUndefined();
  });
});

describe("chunkSpeech", () => {
  it("uzun matnni bo‘laklarga ajratadi", () => {
    const text = Array.from(
      { length: 20 },
      (_, index) => `Bu ${index}-gap va u yetarlicha uzun.`
    ).join(" ");
    const chunks = chunkSpeech(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 180)).toBe(true);
    expect(chunks.join(" ")).toContain("Bu 19-gap");
  });

  it("bo‘sh matn → bo‘sh ro‘yxat", () => {
    expect(chunkSpeech("   ")).toEqual([]);
  });

  it("juda uzun bitta gap bo‘linadi", () => {
    const chunks = chunkSpeech("a".repeat(500), 120);
    expect(chunks.every((chunk) => chunk.length <= 120)).toBe(true);
  });
});

describe("pickVoice", () => {
  const voices = [
    { name: "Microsoft Alena", lang: "ru-RU" },
    { name: "Google o‘zbekcha", lang: "uz-UZ" },
    { name: "Samantha", lang: "en-US" }
  ];

  it("aniq moslik", () => {
    expect(pickVoice(voices, "uz-UZ")?.name).toContain("Google");
  });
  it("prefiks bo‘yicha", () => {
    expect(pickVoice(voices, "en-GB")?.name).toBe("Samantha");
  });
  it("mos ovoz yo‘q", () => {
    expect(pickVoice(voices, "de-DE")).toBeUndefined();
  });
  it("bo‘sh ro‘yxat", () => {
    expect(pickVoice([], "uz-UZ")).toBeUndefined();
  });
});

describe("ovozli tasdiqlash", () => {
  it("tasdiqlash iboralari uch tilda", () => {
    for (const phrase of ["tasdiqlayman", "Ha", "mayli", "подтверждаю", "ок", "yes", "confirm"]) {
      expect(isConfirmUtterance(phrase), phrase).toBe(true);
      expect(detectLocalControl(phrase), phrase).toBe("confirm");
    }
  });

  it("oddiy savol tasdiqlash emas", () => {
    expect(isConfirmUtterance("bugun savdo qancha")).toBe(false);
    expect(detectLocalControl("bugun savdo qancha")).toBeUndefined();
  });

  it("bekor qilish iboralari", () => {
    for (const phrase of ["yo‘q", "bekor qil", "kerak emas", "нет", "no", "cancel"]) {
      expect(isCancelUtterance(phrase), phrase).toBe(true);
      expect(detectLocalControl(phrase), phrase).toBe("cancel");
    }
  });

  it("«to‘xta» stop bo‘lib qoladi (cancel emas)", () => {
    expect(detectLocalControl("to‘xta")).toBe("stop");
    expect(detectLocalControl("stop")).toBe("stop");
  });
});

describe("detectTextLang", () => {
  it("o‘zbekcha", () => {
    expect(detectTextLang("Bugun savdo qancha?")).toBe("uz-UZ");
  });
  it("ruscha", () => {
    expect(detectTextLang("Сколько продаж сегодня?")).toBe("ru-RU");
  });
  it("inglizcha", () => {
    expect(detectTextLang("show today sales report")).toBe("en-US");
  });
  it("o‘zbekcha kirillcha", () => {
    expect(detectTextLang("Бугун савдо қанча?")).toBe("uz-UZ");
  });
  it("bo‘sh matn", () => {
    expect(detectTextLang("")).toBe("uz-UZ");
  });
});
