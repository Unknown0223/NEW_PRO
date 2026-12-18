/**
 * Web Speech API fallback — tinyasr wasm yuklanmasa (eski brauzer,
 * tarmoq xatosi) brauzerning o'z STT'si ishlatiladi.
 *
 * Eslatma: bu fallback audio brauzer serveriga yuborishi mumkin
 * (Chrome). Asosiy yo'l — on-device tinyasr.
 */

export type WebSpeechHandle = {
  stop: () => void;
  /** Web Speech audio qabul qiladi; tinyasr kabi pushAudio kerak emas. */
  pushAudio?: never;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => SpeechRecognitionLike) | null;
}

export function webSpeechAvailable(): boolean {
  return getCtor() !== null;
}

export type WebSpeechCallbacks = {
  onPartial: (text: string) => void;
  onCommit: (text: string) => void;
  onError: (message: string) => void;
  /** Til kodi masalan "uz-UZ" (mavjud bo'lmasa brauzer "en-US'ga tushishi mumkin). */
  lang?: string;
};

/**
 * Web Speech continuous session ochish. Muvaffaqiyatli bo'lsa handle,
 * bo'lmasa null (fallback ham yo'q).
 */
export function startWebSpeech(cb: WebSpeechCallbacks): WebSpeechHandle | null {
  const Ctor = getCtor();
  if (!Ctor) return null;
  try {
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = cb.lang ?? "uz-UZ";
    rec.onresult = (ev) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < ev.results.length; i += 1) {
        const r = ev.results[i]!;
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      if (interim) cb.onPartial(interim.trim());
      if (final) cb.onCommit(final.trim());
    };
    rec.onerror = (ev) => {
      const map: Record<string, string> = {
        "not-allowed": "Mikrofon ruxsati berilmadi",
        "no-speech": "",
        "audio-capture": "Mikrofon topilmadi",
        network: "Tarmoq xatosi (Web Speech)",
        "language-not-supported": "Til qo‘llab-quvvatlanmaydi"
      };
      const msg = map[ev.error ?? ""] ?? (ev.error ? `Web Speech: ${ev.error}` : "");
      if (msg) cb.onError(msg);
    };
    rec.start();
    return {
      stop: () => {
        try {
          rec.stop();
        } catch {
          /* allaqachon to'xtagan */
        }
      }
    };
  } catch {
    return null;
  }
}
