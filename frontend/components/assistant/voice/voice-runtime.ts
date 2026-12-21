/**
 * AI Assistant — brauzer ovoz API’lari uchun yordamchi qatlam.
 *
 * Web Speech API hali standart emas: `SpeechRecognition` ba’zi brauzerlarda
 * `webkit` prefiksi bilan keladi. Bu modul tip xavfsiz kirish nuqtasi va
 * sozlamalarni saqlashni ta’minlaydi.
 */
import { VOICE_LANGS, type MinimalVoice, type VoiceLang } from "./voice-utils";

export type RecognitionAlternative = { transcript: string; confidence?: number };
export type RecognitionResult = {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternative;
};
export type RecognitionResultList = { length: number; [index: number]: RecognitionResult };
export type RecognitionEvent = { resultIndex: number; results: RecognitionResultList };
export type RecognitionError = { error: string; message?: string };

export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionError) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

type RecognitionCtor = new () => Recognition;

export type StoredSettings = {
  wakeEnabled: boolean;
  autoSpeak: boolean;
  lang: VoiceLang;
  wakeWord: string;
};

export const STORAGE_KEY = "salec.ai.voice.v1";

export const DEFAULT_SETTINGS: StoredSettings = {
  wakeEnabled: true,
  autoSpeak: true,
  lang: "uz-UZ",
  wakeWord: "salec"
};

/** Brauzerdagi `SpeechRecognition` konstruktorini qaytaradi (bo‘lmasa `null`). */
export function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** TTS (SpeechSynthesis) mavjudmi? */
export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export type RecognitionHandlers = {
  lang: string;
  onStart: () => void;
  /** Oraliq (final bo‘lmagan) matn. */
  onInterim: (text: string) => void;
  /** Yakuniy matn. */
  onFinal: (text: string) => void;
  /** Xato kodi (`not-allowed`, `no-speech`, ...). */
  onError: (code: string) => void;
  /** Tinglash tugadi (brauzer o‘zi to‘xtatgan bo‘lishi mumkin). */
  onEnd: () => void;
};

/**
 * Tinglash obyektini yaratadi va hodisalarni sodda callback’larga aylantiradi.
 * Konstruktor bo‘lmasa — `null`.
 */
export function createRecognition(handlers: RecognitionHandlers): Recognition | null {
  const RecognitionCtor = getRecognitionCtor();
  if (!RecognitionCtor) return null;
  const recognition = new RecognitionCtor();
  recognition.lang = handlers.lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => handlers.onStart();
  recognition.onresult = (event) => {
    let interimText = "";
    let finalText = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result) continue;
      const alternative = result[0];
      if (!alternative) continue;
      if (result.isFinal) finalText += ` ${alternative.transcript}`;
      else interimText += ` ${alternative.transcript}`;
    }
    handlers.onInterim(interimText.trim());
    if (finalText.trim()) handlers.onFinal(finalText.trim());
  };
  recognition.onerror = (event) => handlers.onError(event.error);
  recognition.onend = () => handlers.onEnd();
  return recognition;
}

/** Brauzerdagi mavjud ovozlar ro‘yxati. */
export function listVoices(): MinimalVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .map((voice) => ({ name: voice.name, lang: voice.lang }));
}

/** Saqlangan sozlamalarni o‘qiydi (buzilgan bo‘lsa — standart). */
export function loadSettings(): StoredSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    return {
      wakeEnabled: parsed.wakeEnabled !== false,
      autoSpeak: parsed.autoSpeak !== false,
      lang: (VOICE_LANGS.find((item) => item.value === parsed.lang)?.value ?? "uz-UZ") as VoiceLang,
      wakeWord:
        typeof parsed.wakeWord === "string" && parsed.wakeWord.trim()
          ? parsed.wakeWord.trim()
          : "salec"
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Sozlamalarni saqlaydi (localStorage yopiq bo‘lsa — jim o‘tadi). */
export function saveSettings(settings: StoredSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* localStorage yopiq bo‘lishi mumkin */
  }
}
