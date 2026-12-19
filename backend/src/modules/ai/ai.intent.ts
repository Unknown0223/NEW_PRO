/**
 * AI Assistant — intent va slot ajratish (rules-based, pure).
 *
 * LLM ixtiyoriy: bu qatlam har doim ishlaydi va LLM javobini tekshirish uchun
 * "fallback" bo‘lib xizmat qiladi.
 */
import { parsePeriod, tashkentToday } from "./ai.dates";
import { escapeRegExp, extractQuoted, has, normalizeText, parseAmount, truncate } from "./ai.text";
import type { AiIntentName, AiKind, AiSlots } from "./ai.types";

import { READ_INTENTS, WRITE_INTENTS, type IntentSpec } from "./ai.intent.catalog";

const ALL_INTENTS: IntentSpec[] = [...WRITE_INTENTS, ...READ_INTENTS];

export const WRITE_INTENT_NAMES = WRITE_INTENTS.map((item) => item.name);

export const ALL_INTENT_NAMES: readonly string[] = ALL_INTENTS.map((item) => item.name);

export function isKnownIntent(intent: string): boolean {
  return ALL_INTENTS.some((item) => item.name === intent);
}

export function isWriteIntent(intent: string): boolean {
  return WRITE_INTENTS.some((item) => item.name === intent);
}

function scoreIntent(q: string, spec: IntentSpec): number {
  let score = 0;
  for (const keyword of spec.keywords) {
    if (q.includes(keyword)) {
      const words = keyword.split(/\s+/).length;
      score += 2 + words * 2;
    }
  }
  return score;
}

export type IntentMatch = { intent: AiIntentName; score: number };

/** Eng yuqori skorli intent; hech narsa topilmasa — `help.capabilities`. */
export function detectIntent(question: string): IntentMatch {
  const q = normalizeText(question);
  let best: IntentMatch = { intent: "help.capabilities", score: 0 };
  for (const spec of ALL_INTENTS) {
    const score = scoreIntent(q, spec);
    if (score > best.score) best = { intent: spec.name, score };
  }
  return best;
}

const STAFF_KINDS: Array<{ kind: string; words: string[] }> = [
  { kind: "expeditor", words: ["ekspeditor", "экспедитор", "expeditor"] },
  { kind: "supervisor", words: ["supervisor", "супервайзер", "supervayzer"] },
  { kind: "skladchik", words: ["skladchik", "omborchi", "кладовщик", "складчик"] },
  { kind: "collector", words: ["inkassator", "collector", "инкассатор"] },
  { kind: "auditor", words: ["auditor", "аудитор"] },
  { kind: "operator", words: ["operator", "оператор"] },
  { kind: "agent", words: ["agent", "агент"] }
];

const PRICE_TYPES: Array<{ value: string; words: string[] }> = [
  { value: "retail", words: ["chakana", "розниц", "retail"] },
  { value: "wholesale", words: ["ulgurji", "оптов", "wholesale"] },
  { value: "gros", words: ["gros", "gross"] },
  { value: "optom", words: ["optom", "оптом"] },
  { value: "cost", words: ["tannarx", "себестоим", "cost"] }
];

function extractSearch(q: string): string | undefined {
  const quoted = extractQuoted(q);
  if (quoted) return quoted;
  const named = q.match(/(?:nomli|ismli|deb nomlangan|названием|имени)\s+([\p{L}\p{N} '-]{2,60})/u);
  if (named?.[1]) return named[1].trim();
  const afterMijoz = q.match(/\b(?:mijoz|клиент|client)\s+([\p{L}][\p{L}'-]{1,40})\b/u);
  if (afterMijoz?.[1]) return afterMijoz[1].trim();
  const sku = q.match(/\b([A-Za-z]{2,6}-?\d{2,10})\b/);
  if (sku?.[1] && /\d/.test(sku[1])) return sku[1];
  const phone = q.match(/(\+?\d{9,13})/);
  if (phone?.[1]) return phone[1];
  const after = q.match(/(?:uchun|для)\s+([\p{L}\p{N} '-]{2,40})/u);
  if (after?.[1]) return after[1].trim();
  return undefined;
}

function extractLimit(q: string): number | undefined {
  const top = q.match(/\b(?:top|eng|первые|первых)\s*(\d{1,3})\b/);
  const tail = q.match(/\b(\d{1,3})\s*(?:ta|та)\b/);
  const value = Number(top?.[1] ?? tail?.[1] ?? 0);
  if (!value) return undefined;
  return Math.min(50, Math.max(1, value));
}

function extractLogin(q: string): string | undefined {
  const m = q.match(/\b(?:login|логин)\s*[:=]?\s*([\p{L}\p{N}._-]{3,32})/u);
  return m?.[1];
}

function extractPassword(q: string): string | undefined {
  const m = q.match(/\b(?:parol|пароль|password)\s*[:=]?\s*(\S{4,64})/u);
  return m?.[1];
}

function extractName(original: string): string | undefined {
  const low = normalizeText(original);
  const explicit = low.match(/\b(?:ismi|fio|ном|ism|fish)\s*[:=]?\s*([\p{L} '-]{2,60})/u);
  if (explicit?.[1]) return explicit[1].trim();
  // «Yangi agent qo'sh: Aziz Karimov, ...» — bosh harfli ism
  const capital = original.match(/[:\-—]\s*([A-ZА-ЯЁ][\p{L}'-]+(?:\s+[A-ZА-ЯЁ][\p{L}'-]+)?)/u);
  return capital?.[1]?.trim();
}

function extractPhone(q: string): string | undefined {
  const m = q.match(/(\+?\d{9,13})/);
  return m?.[1];
}

function extractNumberAfter(q: string, prefixes: string[]): number | undefined {
  for (const prefix of prefixes) {
    const m = q.match(new RegExp(`\\b${escapeRegExp(prefix)}\\s*[#№]?\\s*(\\d{1,10})\\b`, "i"));
    if (m?.[1]) return Number(m[1]);
  }
  return undefined;
}

function extractOrderId(q: string): number | undefined {
  return extractNumberAfter(q, ["buyurtma", "order", "заказ", "raqami", "raqam"]);
}

function extractReturnId(q: string): number | undefined {
  return extractNumberAfter(q, ["qaytarish", "vozvrat", "return", "возврат"]);
}

function extractProductId(q: string): number | undefined {
  return extractNumberAfter(q, ["mahsulot", "tovar", "product", "sku", "tovar_id"]);
}

function extractBranchId(q: string): number | undefined {
  return extractNumberAfter(q, ["filial", "branch", "филиал"]);
}

/** SKU, sana, telefon va #id ni olib tashlab, pul summasini ajratadi. */
function extractMoneyAmount(question: string): number | undefined {
  const cleaned = question
    .replace(/\b[A-Za-z]{2,6}-?\d{2,10}\b/g, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b\d{4}-\d{2}\b/g, " ")
    .replace(/#\d+/g, " ")
    .replace(/\+?\d{9,13}/g, " ");
  return parseAmount(cleaned);
}

function extractYearMonth(q: string, today: string): { year?: number; month?: number } {
  const m = q.match(/(\d{4})[-/](\d{1,2})/);
  if (m) return { year: Number(m[1]), month: Number(m[2]) };
  if (has(q, "shu oy", "bu oy", "joriy oy")) {
    const [y, mo] = today.slice(0, 7).split("-").map(Number);
    return { year: y, month: mo };
  }
  return {};
}

const ORDER_STATUS_WORDS = [
  "tasdiqlandi",
  "yuborildi",
  "yetkazildi",
  "bekor qilindi",
  "bekor",
  "kutilmoqda",
  "confirmed",
  "shipped",
  "cancelled",
  "pending"
] as const;

function extractOrderStatus(q: string): string | undefined {
  return ORDER_STATUS_WORDS.find((word) => q.includes(word));
}

/** Savoldan barcha slotlarni ajratadi. */
export function extractSlots(question: string, today: string = tashkentToday()): AiSlots {
  const q = normalizeText(question);
  const period = parsePeriod(question, today);
  const staffKind = STAFF_KINDS.find((item) => item.words.some((w) => q.includes(w)))?.kind;
  const priceType = PRICE_TYPES.find((item) => item.words.some((w) => q.includes(w)))?.value;
  const wantExport =
    has(q, "excel", "exsel", "fayl", "csv", "yuklab", "скачат", "скачать", "в excel", "выгруз", "otchot fayl") ||
    /\b(xlsx|csv|pdf)\b/.test(q);

  const money = extractMoneyAmount(question);
  const slots: AiSlots = {
    raw: q,
    from: period?.from,
    to: period?.to,
    search: extractSearch(question),
    limit: extractLimit(q),
    amount: money,
    price: money,
    priceType,
    staffKind,
    status: extractOrderStatus(q),
    login: extractLogin(q),
    password: extractPassword(q),
    phone: extractPhone(q),
    name: extractName(question),
    wantExport,
    exportFormat: /\bcsv\b/.test(q) ? "csv" : wantExport ? "xlsx" : undefined,
    active: has(q, "faolsizlantir", "blokla", "deaktiv", "заблокир") ? false : has(q, "faollashtir", "aktivlashtir") ? true : undefined,
    order_id: extractOrderId(q),
    return_id: extractReturnId(q),
    product_id: extractProductId(q),
    branch_id: extractBranchId(q),
    ...extractYearMonth(q, today)
  };

  if (slots.search) slots.search = truncate(slots.search, 60);
  return slots;
}
