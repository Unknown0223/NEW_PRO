/**
 * AI Assistant — Phase 4 javob UX yordamchilari (pure).
 * Dummy qator, bo‘sh xabar, zaif slot, trend, preview yorliqlari.
 */
import { answerLocale } from "./ai.locale";
import { normalizeText } from "./ai.text";
import type { AiSlots } from "./ai.types";

const HELP_HINT =
  /\b(salom|assalomu|assalom|hello|привет|здравствуй|добрый день|nima qila olasan|yordam|help|imkoniyat|что ты умеешь|помощь|qanday savol)\b/i;

export function isHelpQuestion(question: string): boolean {
  return HELP_HINT.test(question ?? "");
}

export function isDummyBranchRow(row: Record<string, unknown>): boolean {
  const name = String(row.name ?? "").trim();
  const key = String(row.branch_key ?? "").trim();
  const blank = (value: string) => value === "" || value === "—" || value === "-";
  if (!blank(name) || !blank(key)) return false;
  const nums = [row.sum, row.fact, row.visited, row.akb, row.quantity].map((value) => Number(value ?? 0));
  return nums.every((n) => !Number.isFinite(n) || n === 0);
}

export function dropDummyBranchRows(rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return rows.filter((row) => !isDummyBranchRow(row));
}

export function emptyFoundMessage(title: string): string {
  const topic = title.trim() || (answerLocale() === "ru" ? "Запрос" : "So‘rov");
  return answerLocale() === "ru" ? `По запросу «${topic}» ничего не найдено` : `«${topic}» bo‘yicha yozuv topilmadi`;
}

export function humanDeniedMessage(message: string | undefined, fallback: string): string {
  const text = (message ?? "").trim();
  if (!text) return fallback;
  if (/Forbidden|Unauthorized|Permission|AccessDenied/i.test(text)) return fallback;
  if (/^[A-Z][A-Za-z0-9_]+$/.test(text)) return fallback;
  return text;
}

export function keepTrendBlock(input: { from?: string; to?: string; rowCount: number }): boolean {
  if (input.rowCount <= 0) return false;
  if (input.from && input.to && input.from === input.to) return false;
  return true;
}

export function missingReadAsk(intent: string, slots: AiSlots): string | undefined {
  const ru = answerLocale() === "ru";
  if (intent === "orders.detail" && !slots.order_id) {
    return ru ? "Укажите номер заказа." : "Buyurtma raqamini yozing.";
  }
  if (intent === "returns.detail" && !slots.return_id) {
    return ru ? "Укажите номер возврата." : "Qaytarish raqamini yozing.";
  }
  return undefined;
}

export function unknownAsk(question: string): string {
  const q = normalizeText(question).slice(0, 80);
  return answerLocale() === "ru"
    ? `Не понял вопрос «${q}». Уточните тему: продажи, долг, склад, сотрудник.`
    : `«${q}» savolini tushunmadim. Mavzuni aniqlashtiring: savdo, qarz, ombor yoki xodim.`;
}

const PRICE_UZ: Record<string, string> = {
  retail: "Chakana",
  wholesale: "Ulgurji",
  gros: "Gross",
  optom: "Optom",
  cost: "Tannarx"
};
const PRICE_RU: Record<string, string> = {
  retail: "Розница",
  wholesale: "Опт",
  gros: "Гросс",
  optom: "Оптом",
  cost: "Себестоимость"
};

const STAFF_UZ: Record<string, string> = {
  agent: "Agent",
  supervisor: "Supervayzer",
  operator: "Operator",
  expeditor: "Ekspeditor",
  collector: "Inkassator",
  auditor: "Auditor",
  skladchik: "Omborchi"
};
const STAFF_RU: Record<string, string> = {
  agent: "Агент",
  supervisor: "Супервайзер",
  operator: "Оператор",
  expeditor: "Экспедитор",
  collector: "Инкассатор",
  auditor: "Аудитор",
  skladchik: "Кладовщик"
};

const PRIORITY_UZ: Record<string, string> = {
  low: "Past",
  normal: "Oddiy",
  high: "Yuqori",
  urgent: "Shoshilinch"
};
const PRIORITY_RU: Record<string, string> = {
  low: "Низкий",
  normal: "Обычный",
  high: "Высокий",
  urgent: "Срочный"
};

export function priceTypeLabel(value: string | undefined): string {
  const key = (value ?? "retail").toLowerCase();
  const map = answerLocale() === "ru" ? PRICE_RU : PRICE_UZ;
  return map[key] ?? value ?? map.retail!;
}

export function staffKindLabel(value: string | undefined): string {
  const key = (value ?? "agent").toLowerCase();
  const map = answerLocale() === "ru" ? STAFF_RU : STAFF_UZ;
  return map[key] ?? value ?? map.agent!;
}

export function priorityLabel(value: string | undefined): string {
  const key = (value ?? "normal").toLowerCase();
  const map = answerLocale() === "ru" ? PRIORITY_RU : PRIORITY_UZ;
  return map[key] ?? value ?? map.normal!;
}

export function previewColumns(): [string, string] {
  return answerLocale() === "ru" ? ["Поле", "Значение"] : ["Maydon", "Qiymat"];
}
