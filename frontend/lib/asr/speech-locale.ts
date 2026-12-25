import type { TtsVoiceLike } from "@/lib/asr/speech-types";

const RECOGNITION_LANGS = ["ru-RU", "uz-UZ", ""] as const;

export function initialRecognitionLang(): string {
  return "ru-RU";
}

export function nextRecognitionLang(current: string): string | null {
  const idx = RECOGNITION_LANGS.indexOf(current as (typeof RECOGNITION_LANGS)[number]);
  if (idx < 0) return "ru-RU";
  if (idx >= RECOGNITION_LANGS.length - 1) return null;
  return RECOGNITION_LANGS[idx + 1];
}

/** Chrome `uz-UZ` ni ba’zan `network` deb qaytaradi, `language-not-supported` emas. */
export function recognitionErrorShouldRetry(code: string | undefined, currentLang: string): boolean {
  if (code !== "language-not-supported" && code !== "network") return false;
  return nextRecognitionLang(currentLang) !== null;
}

function langKey(lang: string): string {
  return lang.trim().toLowerCase().replace(/_/g, "-");
}

function matchVoice(voices: TtsVoiceLike[], wanted: string): TtsVoiceLike | undefined {
  const key = langKey(wanted);
  const prefix = key.split("-")[0];
  return (
    voices.find((v) => langKey(v.lang) === key) ??
    voices.find((v) => langKey(v.lang).startsWith(`${prefix}-`) || langKey(v.lang) === prefix)
  );
}

export function pickTtsVoice(voices: TtsVoiceLike[]): TtsVoiceLike | null {
  return matchVoice(voices, "ru-RU") ?? matchVoice(voices, "uz-UZ") ?? null;
}
