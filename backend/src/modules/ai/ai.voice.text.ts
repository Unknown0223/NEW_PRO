/**
 * AI Assistant — ovozli matnni normallashtirish (pure).
 *
 * Kirill/lotin, son so‘zlari, tinish belgilari va to‘ldiruvchi so‘zlar bilan
 * ishlaydi. `ai.voice.ts` shu qatlam ustiga uyg‘otish so‘zi va boshqaruv
 * buyruqlarini qo‘shadi.
 */

/** Kirill (o‘zbek + rus) → lotin. */
const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  ғ: "g'",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  қ: "q",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  ў: "o'",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "x",
  ҳ: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya"
};

/** Son so‘zlari (o‘zbek + rus transliteratsiyasi). */
const NUMBER_WORDS: Record<string, number> = {
  nol: 0,
  bir: 1,
  ikki: 2,
  uch: 3,
  "to'rt": 4,
  tort: 4,
  besh: 5,
  olti: 6,
  yetti: 7,
  sakkiz: 8,
  "to'qqiz": 9,
  toqqiz: 9,
  toqiz: 9,
  "o'n": 10,
  on: 10,
  yigirma: 20,
  "o'ttiz": 30,
  ottiz: 30,
  qirq: 40,
  ellik: 50,
  oltmish: 60,
  yetmish: 70,
  sakson: 80,
  "to'qson": 90,
  toqson: 90,
  yuz: 100,
  ming: 1_000,
  million: 1_000_000,
  milliard: 1_000_000_000,
  /* Rus (ASR kirillni translit qilgandan keyin) */
  odin: 1,
  odna: 1,
  dva: 2,
  dve: 2,
  tri: 3,
  chetyre: 4,
  pyat: 5,
  shest: 6,
  sem: 7,
  vosem: 8,
  devyat: 9,
  desyat: 10,
  dvadtsat: 20,
  tridtsat: 30,
  sorok: 40,
  pyatdesyat: 50,
  shestdesyat: 60,
  semdesyat: 70,
  vosemdesyat: 80,
  devyanosto: 90,
  sto: 100,
  dvesti: 200,
  trista: 300,
  chetyresta: 400,
  pyatsot: 500,
  shestsot: 600,
  semsot: 700,
  vosemsot: 800,
  devyatsot: 900,
  tysyacha: 1_000,
  tysyach: 1_000,
  tysyachi: 1_000
};

/** Darhol olib tashlanadigan to‘ldiruvchilar. */
const HESITATIONS = new Set(["ee", "e", "eee", "em", "hm", "hmm", "aa", "aaa", "mmm", "uh", "um"]);

/** Faqat gap boshida/oxirida olib tashlanadigan xushmuomalalik so‘zlari. */
const LEADING_FILLERS = new Set([
  "ana",
  "xop",
  "xo'sh",
  "xosh",
  "mayli",
  "qani",
  "endi",
  "iltimos",
  "mumkin",
  "bo'lsa",
  "bolsa",
  "ok",
  "okay",
  "salom"
]);

/** Apostrof variantlarini bitta ko‘rinishga keltiradi. */
export function unifyApostrophes(text: string): string {
  return text.replace(/[’‘`ʻʼ´]/g, "'");
}

/** Token ichidagi tinish belgilarini olib tashlaydi. */
export function bareToken(token: string): string {
  return token.replace(/[^a-z0-9']/g, "");
}

/** Kirill matnni lotinga o‘giradi (harf-harf, registrni saqlab). */
export function cyrillicToLatin(input: string): string {
  if (!input) return "";
  let out = "";
  for (const char of input) {
    const lower = char.toLowerCase();
    const mapped = CYRILLIC[lower];
    if (mapped === undefined) {
      out += char;
      continue;
    }
    if (char === lower) out += mapped;
    else out += mapped.charAt(0).toUpperCase() + mapped.slice(1);
  }
  return out;
}

/** Son so‘zlari ketma-ketligini qiymatga aylantiradi. */
function numberFromRun(values: number[]): number | undefined {
  if (!values.length) return undefined;
  let total = 0;
  let current = 0;
  for (const value of values) {
    if (value >= 1_000) {
      total += (current || 1) * value;
      current = 0;
      continue;
    }
    if (value === 100) {
      current = (current || 1) * 100;
      continue;
    }
    current += value;
  }
  const result = total + current;
  return Number.isFinite(result) && result >= 0 ? result : undefined;
}

/** So‘z bilan aytilgan sonlarni raqamga aylantiradi: «yuz ellik ming» → `150000`. */
export function wordsToNumbers(input: string): string {
  if (!input) return "";
  const tokens = input.split(" ").filter(Boolean);
  const out: string[] = [];
  let index = 0;
  while (index < tokens.length) {
    const bare = bareToken(tokens[index]!);
    if (NUMBER_WORDS[bare] === undefined) {
      out.push(tokens[index]!);
      index += 1;
      continue;
    }
    const run: number[] = [];
    let cursor = index;
    while (cursor < tokens.length) {
      const value = NUMBER_WORDS[bareToken(tokens[cursor]!)] as number | undefined;
      if (value === undefined) break;
      run.push(value);
      cursor += 1;
    }
    const numeric = numberFromRun(run);
    if (numeric === undefined) {
      out.push(tokens[index]!);
      index += 1;
      continue;
    }
    /* «1,5 million» → 1500000: raqam ustiga ko‘paytiruvchi kelsa qo‘shamiz. */
    const previous = out[out.length - 1];
    if (
      run.length === 1 &&
      run[0]! >= 1_000 &&
      previous !== undefined &&
      /^\d+(\.\d+)?$/.test(previous)
    ) {
      out[out.length - 1] = String(Math.round(Number(previous) * run[0]!));
      index = cursor;
      continue;
    }
    out.push(String(numeric));
    index = cursor;
  }
  return out.join(" ");
}

/**
 * ASR matnini normallashtiradi.
 *
 * 1. Kirill → lotin.
 * 2. Sanalar va o‘nlik kasrlar himoyalanadi, qolgan tinish belgilari tozalanadi.
 * 3. Sonlar («o‘n besh ming») raqamga aylanadi.
 * 4. To‘ldiruvchi so‘zlar olib tashlanadi.
 */
export function normalizeVoiceTranscript(raw: string): string {
  if (!raw || !raw.trim()) return "";
  let text = unifyApostrophes(cyrillicToLatin(raw)).toLowerCase();
  /* Sanalarni buzmaslik uchun oldindan `YYYY-MM-DD` ga keltiramiz. */
  text = text.replace(/(\d{1,2})[./](\d{1,2})[./](\d{4})/g, "$3-$2-$1");
  /* O‘nlik kasrlarni himoya qilamiz: «1,5» → «1.5». */
  text = text.replace(/(\d)[.,](\d)/g, "$1\u0001$2");
  text = text
    .replace(/[«»""„”]/g, " ")
    .replace(/[–—]/g, " ")
    .replace(/[.,!?;:()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\u0001/g, ".")
    .trim();
  text = wordsToNumbers(text);
  const tokens = text
    .split(" ")
    .filter(Boolean)
    .filter((token) => !HESITATIONS.has(bareToken(token)));
  while (tokens.length && LEADING_FILLERS.has(bareToken(tokens[0]!))) tokens.shift();
  while (tokens.length && LEADING_FILLERS.has(bareToken(tokens[tokens.length - 1]!))) tokens.pop();
  return tokens.join(" ").trim();
}
