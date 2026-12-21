/**
 * AI Assistant — uyg‘otish so‘zi va ovozli boshqaruv (pure).
 *
 * Matn normallashtirish `ai.voice.text.ts` da; bu modul «Salec» kabi nomni
 * ajratadi, qisqa boshqaruv buyruqlarini taniydi va `ai/ask` oqimiga tayyor
 * buyruq qaytaradi.
 */
import { isCancelPhrase, isConfirmPhrase } from "./ai.language";
import { normalizeText } from "./ai.text";
import {
  bareToken,
  cyrillicToLatin,
  normalizeVoiceTranscript,
  unifyApostrophes
} from "./ai.voice.text";

export { cyrillicToLatin, normalizeVoiceTranscript, wordsToNumbers } from "./ai.voice.text";

export type VoiceControl = "stop" | "repeat" | "cancel" | "new" | "help" | "confirm";

export type WakeResult = {
  /** Uyg‘otish so‘zi topildimi? */
  found: boolean;
  /** Topilgan uyg‘otish so‘zi (masalan `salec`). */
  wakeWord?: string;
  /** Uyg‘otish so‘zidan keyingi buyruq. */
  command: string;
  /** Faqat nom aytildi, buyruq yo‘q (masalan «Salec»). */
  wakeOnly: boolean;
};

export type NormalizedVoiceCommand = {
  /** ASR bergan asl matn. */
  transcript: string;
  /** Normallashtirilgan to‘liq matn. */
  normalized: string;
  /** Uyg‘otish so‘zi (agar aytilgan bo‘lsa). */
  wakeWord?: string;
  /** Faqat uyg‘otish so‘zi aytilgan. */
  wakeOnly: boolean;
  /** Boshqaruv buyrug‘i (to‘xta / takrorla / bekor qil ...). */
  control?: VoiceControl;
  /** Yordamchiga yuboriladigan buyruq matni. */
  command: string;
  /** Buyruq bo‘shmi? */
  empty: boolean;
};

/** Standart uyg‘otish so‘zlari — brend nomi va eng ko‘p uchraydigan ASR variantlari. */
export const DEFAULT_WAKE_WORDS: readonly string[] = [
  "salec",
  "sales",
  "salek",
  "selec",
  "seles",
  "salec ai",
  "sales arena",
  "salesarena",
  "saleс"
];

/** Levenshtein masofasi (uyg‘otish so‘zining ASR variantlari uchun). */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let previous = Array.from({ length: n + 1 }, (_, index) => index);
  for (let i = 1; i <= m; i += 1) {
    const current = [i];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
    }
    previous = current;
  }
  return previous[n]!;
}

/** Bitta token uyg‘otish so‘zimi? */
export function isWakeToken(
  token: string,
  wakeWords: readonly string[] = DEFAULT_WAKE_WORDS
): boolean {
  const clean = bareToken(token);
  if (!clean) return false;
  for (const word of wakeWords) {
    const target = bareToken(unifyApostrophes(word.toLowerCase()));
    if (!target) continue;
    if (clean === target) return true;
    /* Qisqa brend so‘zlari uchun 1 harf farqga ruxsat (ASR xatosi). */
    if (target.length >= 4 && clean.length >= 4 && levenshtein(clean, target) <= 1) return true;
  }
  return false;
}

/** Uyg‘otish so‘zidan keyingi «ai», «yordamchi» kabi murojaatlarni olib tashlaydi. */
function stripAddress(tokens: string[]): string[] {
  const out = [...tokens];
  while (out.length) {
    const first = bareToken(out[0]!);
    if (["ai", "yordamchi", "assistant", "assistent", "pomoshnik", "помощник"].includes(first)) {
      out.shift();
      continue;
    }
    break;
  }
  return out;
}

/**
 * Uyg‘otish so‘zini topadi va undan keyingi buyruqni ajratadi.
 * «Salec, bugun savdo qancha?» → `{ found: true, command: "bugun savdo qancha" }`.
 */
export function detectWakeWord(
  text: string,
  wakeWords: readonly string[] = DEFAULT_WAKE_WORDS
): WakeResult {
  const normalized = normalizeText(unifyApostrophes(cyrillicToLatin(text))).replace(
    /[.,!?;:()[\]{}«»""„”]/g,
    " "
  );
  const tokens = normalized.split(" ").filter(Boolean);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    /* Ikki tokenli variant birinchi tekshiriladi: «sales arena», «salec yordamchi». */
    const next = tokens[index + 1];
    if (next) {
      const pair = `${bareToken(token)}${bareToken(next)}`;
      const pairMatches = wakeWords.some(
        (word) => bareToken(unifyApostrophes(word.toLowerCase())).replace(/\s+/g, "") === pair
      );
      if (pairMatches) {
        const command = stripAddress(tokens.slice(index + 2)).join(" ");
        return { found: true, wakeWord: pair, command, wakeOnly: !command };
      }
    }
    if (!isWakeToken(token, wakeWords)) continue;
    const command = stripAddress(tokens.slice(index + 1)).join(" ");
    return { found: true, wakeWord: bareToken(token), command, wakeOnly: !command };
  }
  return { found: false, command: normalized.trim(), wakeOnly: false };
}

/**
 * Ovozli boshqaruv buyrug‘i (faqat qisqa va aniq iboralar).
 *
 * Tartib muhim: «to‘xta» → stop, «ha/tasdiqlayman» → confirm; qolgan
 * iboralar (yo‘q/bekor qil) → cancel. Uch tilda ham ishlaydi.
 */
export function detectVoiceControl(command: string): VoiceControl | undefined {
  const text = normalizeText(command)
    .replace(/[.,!?;:()[\]{}]/g, "")
    .trim();
  if (!text) return undefined;
  if (/^(to'xta|to'xtang|toxta|toxtang|bas|stop|стоп|jim bo'l|ovozni o'chir)$/.test(text))
    return "stop";
  if (/^(takrorla|takrorlang|qaytar|qaytaring|qayta ayt|repeat|повтори|повторите|repeat please)$/.test(text)) {
    return "repeat";
  }
  if (/^(yangi suhbat|new chat|новый чат)$/.test(text)) return "new";
  if (/^(yordam|help|помощь)$/.test(text)) return "help";
  if (isConfirmPhrase(text)) return "confirm";
  if (isCancelPhrase(text)) return "cancel";
  return undefined;
}

/**
 * To‘liq ovozli oqim: normallashtirish + uyg‘otish so‘zi + boshqaruv.
 * Route shu funksiyadan keyin `command` ni `ai/ask` ga yuboradi.
 */
export function normalizeVoiceCommand(
  raw: string,
  options: { wakeWords?: readonly string[] } = {}
): NormalizedVoiceCommand {
  const transcript = String(raw ?? "");
  const normalized = normalizeVoiceTranscript(transcript);
  const wake = detectWakeWord(normalized, options.wakeWords ?? DEFAULT_WAKE_WORDS);
  const command = (wake.found ? wake.command : normalized).trim();
  const control = detectVoiceControl(command);
  return {
    transcript,
    normalized,
    wakeWord: wake.wakeWord,
    wakeOnly: wake.found && !command,
    control,
    command,
    empty: !command
  };
}

/** UI va TTS uchun tilni normallashtiradi. */
export function voiceLanguage(lang?: string): "uz-UZ" | "ru-RU" | "en-US" {
  const raw = (lang ?? "").toLowerCase();
  if (raw.startsWith("ru")) return "ru-RU";
  if (raw.startsWith("en")) return "en-US";
  return "uz-UZ";
}
