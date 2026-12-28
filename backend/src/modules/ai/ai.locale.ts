/**
 * AI Assistant — javob tili (uz/ru) va so‘rov davomidagi locale.
 * Default: o‘zbek. Aniq ruscha savol → ru.
 */
import { AsyncLocalStorage } from "node:async_hooks";

export type AnswerLocale = "uz" | "ru";

const store = new AsyncLocalStorage<AnswerLocale>();

const UZ_HINT =
  /\b(bo['']yicha|shu oy|bugun|bugungi|qancha|qarzdor|ombor|filial|tabel|savdo|moliya|nima|salom|qoldiq|xodim|mahsulot)\b/i;

export function detectAnswerLocale(question: string, hint?: string): AnswerLocale {
  if (hint === "ru" || hint === "uz") return hint;
  const q = (question ?? "").trim();
  if (!q) return "uz";
  if (UZ_HINT.test(q)) return "uz";
  const cyr = (q.match(/[а-яё]/gi) ?? []).length;
  const lat = (q.match(/[a-z']/gi) ?? []).length;
  if (cyr >= 3 && cyr > lat) return "ru";
  return "uz";
}

export function answerLocale(): AnswerLocale {
  return store.getStore() ?? "uz";
}

export function withAnswerLocale<T>(locale: AnswerLocale, fn: () => T): T {
  return store.run(locale, fn);
}
