/**
 * AI Assistant — ovozli rejim yordamchilari (pure).
 *
 * Brauzerdagi Web Speech API uchun: uyg‘otish so‘zini aniqlash, boshqaruv
 * buyruqlari, TTS matnini bo‘laklash va ovoz tanlash.
 */

export type VoiceLang = "uz-UZ" | "ru-RU" | "en-US";

export type LocalVoiceControl = "stop" | "repeat" | "cancel" | "new" | "help" | "confirm";

/**
 * Uyg‘otish so‘zlari. ASR brend nomini buzishi mumkin, shuning uchun eng ko‘p
 * uchraydigan variantlar ham qo‘shilgan (lotin + kirill).
 */
export const VOICE_WAKE_WORDS: readonly string[] = [
  "salec",
  "salek",
  "sales",
  "selec",
  "seles",
  "salec ai",
  "sales arena",
  "salesarena",
  "салек",
  "сэлек",
  "сейлек",
  "селек",
  "салес",
  "сейлс арена"
];

export const VOICE_LANGS: ReadonlyArray<{ value: VoiceLang; label: string }> = [
  { value: "uz-UZ", label: "O‘zbekcha" },
  { value: "ru-RU", label: "Русский" },
  { value: "en-US", label: "English" }
];

/** Kichik harfga o‘tkazadi, apostrof variantlarini birlashtiradi. */
export function normalizeVoiceText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`ʻʼ´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function bareToken(token: string): string {
  return token.replace(/[^a-z0-9'а-яё]/gi, "");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let previous = Array.from({ length: n + 1 }, (_, i) => i);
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

/** Token uyg‘otish so‘ziga o‘xshashmi (1 harf xatoga ruxsat). */
function matchesWakeToken(token: string, wakeWords: readonly string[]): boolean {
  if (!token) return false;
  for (const word of wakeWords) {
    const target = word.toLowerCase();
    if (target.includes(" ")) continue;
    if (token === target) return true;
    if (target.length >= 4 && token.length >= 4 && levenshtein(token, target) <= 1) return true;
  }
  return false;
}

/**
 * Matndan uyg‘otish so‘zini va buyruqni ajratadi.
 * «Salec, bugun savdo qancha?» → `{ wake: true, command: "bugun savdo qancha" }`.
 */
export function extractVoiceCommand(
  text: string,
  wakeWords: readonly string[] = VOICE_WAKE_WORDS
): { wake: boolean; command: string; wakeOnly: boolean; wakeWord?: string } {
  const normalized = normalizeVoiceText(text).replace(/[.,!?;:()«»"“”]/g, " ");
  const compact = normalized.replace(/\s+/g, " ").trim();
  /* 1) Ikki/uch tokenli iboralar. */
  for (const word of wakeWords) {
    const target = word.toLowerCase();
    if (!target.includes(" ")) continue;
    const index = compact.indexOf(target);
    if (index < 0) continue;
    const after = compact.slice(index + target.length);
    if (after && /[a-zа-яё']/i.test(after[0]!)) continue;
    const command = stripAddress(after);
    return { wake: true, wakeWord: target, command, wakeOnly: !command };
  }
  /* 2) Bitta token. */
  const tokens = compact.split(" ").filter(Boolean);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = bareToken(tokens[index]!);
    if (!matchesWakeToken(token, wakeWords)) continue;
    const rest = tokens.slice(index + 1);
    const command = stripAddress(rest.join(" "));
    return { wake: true, wakeWord: token, command, wakeOnly: !command };
  }
  return { wake: false, command: compact, wakeOnly: false };
}

function stripAddress(text: string): string {
  return text
    .trim()
    .replace(/^(ai|yordamchi|assistant|assistent)\s+/i, "")
    .replace(/^[,.;:!?-]+\s*/, "")
    .trim();
}

/** Tasdiqlash iboralari (o‘zbek / rus / ingliz). */
const CONFIRM_RE =
  /^(ha|xa|ok|okay|mayli|xo'p|xop|tasdiq|tasdiqla|tasdiqlang|tasdiqlayman|tasdiqlamoqchiman|bajar|bajaring|да|ок|окей|подтверди|подтвердите|подтверждаю|подтвердить|выполни|согласен|yes|yeah|yep|confirm|confirmed|approve|approved)$/;

/** Bekor qilish iboralari (qo‘shimcha variantlar). */
const CANCEL_RE =
  /^(bekor qil|bekor qiling|bekor qilinsin|yo'q|yoq|kerak emas|отмена|отмени|отмените|нет|не надо|cancel|no|nope|never mind|abort)$/;

/** Matn tasdiqlash iborasimi? */
export function isConfirmUtterance(text: string): boolean {
  const value = normalizeVoiceText(text)
    .replace(/[.,!?;:()«»"“”]/g, "")
    .trim();
  return Boolean(value) && CONFIRM_RE.test(value);
}

/** Matn bekor qilish iborasimi? */
export function isCancelUtterance(text: string): boolean {
  const value = normalizeVoiceText(text)
    .replace(/[.,!?;:()«»"“”]/g, "")
    .trim();
  return Boolean(value) && CANCEL_RE.test(value);
}

/**
 * Qisqa ovozli boshqaruv buyrug‘i (TTS/takrorlash/tasdiqlash uchun darhol
 * ishlaydi). Tasdiqlash va bekor qilish iboralari uch tilda tushuniladi.
 */
export function detectLocalControl(text: string): LocalVoiceControl | undefined {
  const value = normalizeVoiceText(text)
    .replace(/[.,!?;:()«»"“”]/g, "")
    .trim();
  if (!value) return undefined;
  if (/^(to'xta|to'xtang|toxta|toxtang|bas|stop|стоп|jim bo'l|ovozni o'chir)$/.test(value))
    return "stop";
  if (/^(takrorla|takrorlang|qaytar|qaytaring|qayta ayt|repeat|повтори|повторите)$/.test(value)) {
    return "repeat";
  }
  if (/^(yangi suhbat|new chat|новый чат)$/.test(value)) return "new";
  if (/^(yordam|help|помощь)$/.test(value)) return "help";
  if (isConfirmUtterance(value)) return "confirm";
  if (isCancelUtterance(value)) return "cancel";
  return undefined;
}

/**
 * Matn tilini taxminiy aniqlaydi (backend `ai.language.ts` bilan bir xil
 * mantiq, soddalashtirilgan). Ovozli panel tilni avtomatik tanlashi mumkin.
 */
export function detectTextLang(text: string): VoiceLang {
  const raw = String(text ?? "").toLowerCase();
  if (!raw.trim()) return "uz-UZ";
  const cyr = (raw.match(/[а-яёўқғҳ]/gu) ?? []).length;
  const lat = (raw.match(/[a-z]/gu) ?? []).length;
  if (cyr > 0 && cyr >= lat) {
    /* O‘zbek kirillchasiga xos harflar → o‘zbekcha. */
    if (/[ўқғҳ]/u.test(raw)) return "uz-UZ";
    if (/[ыъэёюящц]/u.test(raw)) return "ru-RU";
    return "uz-UZ";
  }
  const en = [
    "the",
    "show",
    "list",
    "today",
    "sales",
    "report",
    "tasks",
    "access",
    "confirm",
    "user"
  ].filter((word) => raw.includes(word)).length;
  const uz = [
    "bugun",
    "savdo",
    "qancha",
    "qarz",
    "ombor",
    "mijoz",
    "xodim",
    "vazifa",
    "bonus",
    "dostup"
  ].filter((word) => raw.includes(word)).length;
  if (en > uz) return "en-US";
  return "uz-UZ";
}

/**
 * Uzun matnni TTS uchun bo‘laklarga ajratadi.
 * Chrome uzun (`>200` belgi) utterance’ni to‘xtatib qo‘yishi mumkin.
 */
export function chunkSpeech(text: string, max = 180): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean
    .split(/(?<=[.!?…])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (sentence.length > max) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const parts = sentence.split(/(?<=,)\s+/);
      for (const part of parts) {
        if (part.length > max) {
          for (let index = 0; index < part.length; index += max) {
            chunks.push(part.slice(index, index + max));
          }
          continue;
        }
        if ((current + " " + part).trim().length > max && current) {
          chunks.push(current);
          current = part;
        } else {
          current = `${current} ${part}`.trim();
        }
      }
      continue;
    }
    if ((current + " " + sentence).trim().length > max && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current = `${current} ${sentence}`.trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export type MinimalVoice = { name: string; lang: string };

/** Tilga mos ovozni tanlaydi (aniq moslik → til prefiksi → birinchi mavjud). */
export function pickVoice(voices: readonly MinimalVoice[], lang: string): MinimalVoice | undefined {
  if (!voices.length) return undefined;
  const exact = voices.find(
    (voice) => voice.lang.replace("_", "-").toLowerCase() === lang.toLowerCase()
  );
  if (exact) return exact;
  const prefix = lang.slice(0, 2).toLowerCase();
  const byPrefix = voices.filter((voice) => voice.lang.toLowerCase().startsWith(prefix));
  if (!byPrefix.length) return undefined;
  const preferred =
    byPrefix.find((voice) => /google|microsoft|natural|premium/i.test(voice.name)) ?? byPrefix[0];
  return preferred;
}
