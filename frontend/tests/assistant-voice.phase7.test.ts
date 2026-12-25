import { describe, expect, it } from "vitest";
import {
  applyRecognizedText,
  getSpeechRecognitionCtor,
  initialRecognitionLang,
  LISTENING_LABEL,
  nextRecognitionLang,
  recognitionErrorShouldRetry,
  pickTtsVoice,
  speakableAnswerText,
  speechRecognitionErrorUz,
  speechRecognitionSupported,
  speechSynthesisSupported,
  speechUnsupportedUz,
  type SpeechRecognitionCtor,
  type SpeechRecognitionLike
} from "@/lib/asr";

function fakeRecognitionCtor(): SpeechRecognitionCtor {
  return class FakeRecognition implements SpeechRecognitionLike {
    lang = "";
    continuous = false;
    interimResults = false;
    onresult = null;
    onerror = null;
    onend = null;
    start() {}
    stop() {}
    abort() {}
  };
}

describe("speech support detection", () => {
  it("SpeechRecognition bo‘lsa qo‘llab-quvvatlanadi", () => {
    const Ctor = fakeRecognitionCtor();
    expect(speechRecognitionSupported({ SpeechRecognition: Ctor })).toBe(true);
    expect(getSpeechRecognitionCtor({ SpeechRecognition: Ctor })).toBe(Ctor);
  });

  it("faqat webkitSpeechRecognition bo‘lsa ham qo‘llab-quvvatlanadi", () => {
    const Ctor = fakeRecognitionCtor();
    expect(speechRecognitionSupported({ webkitSpeechRecognition: Ctor })).toBe(true);
    expect(getSpeechRecognitionCtor({ webkitSpeechRecognition: Ctor })).toBe(Ctor);
  });

  it("ikkala konstruktor yo‘q bo‘lsa mikrofon yashirin", () => {
    expect(speechRecognitionSupported({})).toBe(false);
    expect(speechRecognitionSupported(null)).toBe(false);
    expect(getSpeechRecognitionCtor(undefined)).toBeNull();
  });

  it("speechSynthesis bor-yo‘qligi TTS tugmasini belgilaydi", () => {
    expect(speechSynthesisSupported({ speechSynthesis: { speak() {} } })).toBe(true);
    expect(speechSynthesisSupported({})).toBe(false);
    expect(speechSynthesisSupported(null)).toBe(false);
  });
});

describe("recognition locale fallback", () => {
  it("avval ru-RU ni tanlaydi", () => {
    expect(initialRecognitionLang()).toBe("ru-RU");
  });

  it("ru-RU rad etilsa uz-UZ, keyin brauzer default", () => {
    expect(nextRecognitionLang("ru-RU")).toBe("uz-UZ");
    expect(nextRecognitionLang("uz-UZ")).toBe("");
    expect(nextRecognitionLang("")).toBeNull();
  });

  it("ru-RU network xatosida keyingi tilga o‘tadi", () => {
    expect(recognitionErrorShouldRetry("network", "ru-RU")).toBe(true);
    expect(recognitionErrorShouldRetry("language-not-supported", "ru-RU")).toBe(true);
    expect(recognitionErrorShouldRetry("network", "uz-UZ")).toBe(true);
    expect(recognitionErrorShouldRetry("network", "")).toBe(false);
    expect(recognitionErrorShouldRetry("not-allowed", "ru-RU")).toBe(false);
  });
});

describe("TTS voice pick", () => {
  const voices = [
    { lang: "en-US", name: "English" },
    { lang: "ru-RU", name: "Russian" },
    { lang: "uz-UZ", name: "Uzbek" }
  ];

  it("ru-RU ovozini afzal ko‘radi", () => {
    expect(pickTtsVoice(voices)?.lang).toBe("ru-RU");
  });

  it("ruscha yo‘q bo‘lsa uz-UZ", () => {
    expect(pickTtsVoice(voices.filter((v) => v.lang !== "ru-RU"))?.lang).toBe("uz-UZ");
  });

  it("mos ovoz yo‘q bo‘lsa null — default ovoz", () => {
    expect(pickTtsVoice([{ lang: "en-US", name: "English" }])).toBeNull();
    expect(pickTtsVoice([])).toBeNull();
  });
});

describe("Uzbek speech errors", () => {
  it("tinglash holati o‘zbekcha", () => {
    expect(LISTENING_LABEL).toBe("Слушаю…");
  });

  it("mikrofon ruxsati yo‘q", () => {
    expect(speechRecognitionErrorUz("not-allowed")).toMatch(/микрофон|доступ/i);
    expect(speechRecognitionErrorUz("service-not-allowed")).toMatch(/микрофон|доступ/i);
  });

  it("qo‘llab-quvvatlanmagan brauzer", () => {
    expect(speechUnsupportedUz()).toMatch(/браузер/i);
    expect(speechUnsupportedUz()).toMatch(/напишите/i);
  });

  it("bekor qilish xato emas", () => {
    expect(speechRecognitionErrorUz("aborted")).toBe("");
  });

  it("noma’lum xato yozishga yo‘naltiradi", () => {
    expect(speechRecognitionErrorUz("weird")).toMatch(/напишите/i);
  });
});

describe("composer and speakable text", () => {
  it("tanilgan matn composer ni to‘ldiradi", () => {
    expect(applyRecognizedText("", "Bugun savdo qancha")).toBe("Bugun savdo qancha");
  });

  it("mavjud yozuvga qo‘shiladi va 500 belgidan oshmaydi", () => {
    expect(applyRecognizedText("Salom", "dunyo")).toBe("Salom dunyo");
    expect(applyRecognizedText("a".repeat(498), "xyz").length).toBe(500);
  });

  it("javob matnini o‘qish uchun yig‘adi", () => {
    expect(
      speakableAnswerText({
        title: "Savdo",
        summary: ["Bugun 10 mln"],
        lines: ["Naqd 6 mln"],
        text: "fallback"
      })
    ).toBe("Savdo. Bugun 10 mln. Naqd 6 mln");
  });

  it("javob bo‘lmasa xabar matnini oladi", () => {
    expect(speakableAnswerText({ text: "Oddiy javob" })).toBe("Oddiy javob");
  });
});
