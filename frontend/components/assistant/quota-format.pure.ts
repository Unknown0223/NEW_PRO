/**
 * AI kvota paneli uchun sof formatlash (React’siz — testlanadi).
 */

export type QuotaKind = "ask" | "write" | "voice" | "export";

export type QuotaLang = "uz" | "ru";

const KIND_LABELS: Record<QuotaLang, Record<QuotaKind, string>> = {
  uz: {
    ask: "Savollar",
    write: "Tasdiqlangan amallar",
    voice: "Ovozli buyruqlar",
    export: "Eksportlar"
  },
  ru: {
    ask: "Вопросы",
    write: "Подтверждённые действия",
    voice: "Голосовые команды",
    export: "Выгрузки"
  }
};

const RESET_LABEL: Record<QuotaLang, string> = {
  uz: "Chegara har bir akkaunt uchun alohida va har kuni 00:00 (Toshkent) da yangilanadi.",
  ru: "Лимит для каждого аккаунта отдельный и обновляется каждый день в 00:00 (Ташкент)."
};

const HISTORY_LABEL: Record<QuotaLang, { all: string; mine: string }> = {
  uz: { all: "Butun jurnal", mine: "Mening tarixim" },
  ru: { all: "Весь журнал", mine: "Моя история" }
};

/** Brauzer tilidan oddiy til kodini oladi. */
export function detectLang(navLang: string | undefined | null): QuotaLang {
  return String(navLang ?? "")
    .toLowerCase()
    .startsWith("ru")
    ? "ru"
    : "uz";
}

export function quotaKindLabel(kind: QuotaKind, lang: QuotaLang = "uz"): string {
  return KIND_LABELS[lang][kind];
}

export function quotaResetNote(lang: QuotaLang = "uz"): string {
  return RESET_LABEL[lang];
}

export function quotaHistoryLabel(
  canSeeAll: boolean,
  lang: QuotaLang = "uz"
): string {
  return canSeeAll ? HISTORY_LABEL[lang].all : HISTORY_LABEL[lang].mine;
}

/** «used/limit» matni (limit 0 → `0/0`). */
export function quotaCounter(used: number, limit: number): string {
  const safeUsed = Math.max(0, Math.floor(used));
  const safeLimit = Math.max(0, Math.floor(limit));
  return `${safeUsed}/${safeLimit}`;
}

/** Indikator ohangi: to‘lgan / yaqin / normal. */
export function quotaTone(used: number, limit: number): "full" | "near" | "ok" {
  const safeLimit = Math.max(0, Math.floor(limit));
  const safeUsed = Math.max(0, Math.floor(used));
  if (safeLimit > 0 && safeUsed >= safeLimit) return "full";
  if (safeLimit > 0 && safeUsed / safeLimit >= 0.8) return "near";
  return "ok";
}
