/**
 * AI Assistant — kvota yordamchi hisob-kitoblari (sof, prisma/Redis’siz).
 *
 * Bu yerdagi funksiyalar testlarda to‘g‘ridan-to‘g‘ri chaqiriladi:
 * foiz, «chegara yaqin» holati, ogohlantirish matni (uz/ru/en),
 * oylik kalit va oylik limit.
 */

export type QuotaKind = "ask" | "write" | "voice" | "export";

/** Chegara «yaqin» hisoblanadigan ulush (80%). */
export const QUOTA_WARN_RATIO = 0.8;

const KIND_LABELS: Record<QuotaKind, Record<"uz" | "ru" | "en", string>> = {
  ask: { uz: "savol", ru: "вопросов", en: "questions" },
  write: { uz: "tasdiqlangan amal", ru: "подтверждённых действий", en: "confirmed actions" },
  voice: { uz: "ovozli buyruq", ru: "голосовых команд", en: "voice commands" },
  export: { uz: "eksport", ru: "экспортов", en: "exports" }
};

/** Ishlatilgan ulush (%). Limit 0 bo‘lsa — 100. */
export function usagePercent(used: number, limit: number): number {
  const safeLimit = Math.max(0, Math.floor(limit));
  if (safeLimit <= 0) return 100;
  const safeUsed = Math.max(0, Math.floor(used));
  return Math.min(100, Math.round((safeUsed / safeLimit) * 100));
}

/** Chegaraga yaqinmi (standart 80%). Limit 0 → `false` (bloklangan, alohida holat). */
export function isNearLimit(used: number, limit: number, ratio = QUOTA_WARN_RATIO): boolean {
  const safeLimit = Math.max(0, Math.floor(limit));
  if (safeLimit <= 0) return false;
  const safeUsed = Math.max(0, Math.floor(used));
  return safeUsed / safeLimit >= ratio;
}

/** Ogohlantirish matni: «Chegara yaqin: 240/300 savol. Yana 60 ta qoldi.» */
export function quotaWarnText(
  kind: QuotaKind,
  used: number,
  limit: number,
  lang: "uz" | "ru" | "en" = "uz"
): string {
  const safeLimit = Math.max(0, Math.floor(limit));
  const safeUsed = Math.max(0, Math.min(safeLimit, Math.floor(used)));
  const left = Math.max(0, safeLimit - safeUsed);
  const label = KIND_LABELS[kind][lang];
  if (lang === "ru") {
    return `Лимит почти исчерпан: ${safeUsed}/${safeLimit} ${label}. Осталось ${left}.`;
  }
  if (lang === "en") {
    return `Daily limit is almost used: ${safeUsed}/${safeLimit} ${label}. ${left} left.`;
  }
  return `Kunlik chegara yaqin: ${safeUsed}/${safeLimit} ta ${label}. Yana ${left} ta qoldi.`;
}

/** Toshkent bo‘yicha oy kaliti (`YYYY-MM`). */
export function monthKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}`;
}

/** Kunlik chegaradan oylik chegarani hisoblaydi (standart 30 kun). */
export function monthlyLimit(daily: number, days = 30): number {
  const safeDaily = Math.max(0, Math.floor(daily));
  const safeDays = Math.max(1, Math.floor(days));
  return safeDaily * safeDays;
}

/** Oylik reja: kunlik limitdan olingan qiymat yoki sozlamadagi `monthly`. */
export function resolveMonthlyLimit(
  daily: number,
  configured: unknown,
  days = 30
): number {
  const value = Number(configured);
  if (Number.isFinite(value) && value > 0) return Math.floor(value);
  return monthlyLimit(daily, days);
}
