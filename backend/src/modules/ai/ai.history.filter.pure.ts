/**
 * AI tarixi filtrlari — sof (prisma’siz) qurilish.
 *
 * Natija Prisma `where` obyekti shaklida, lekin bu yerda hech qanday DB
 * import yo‘q — testlarda bemalol chaqiriladi.
 */

export type AiHistoryFilters = {
  /** `ask` | `preview` | `confirm` | `export` | `denied` */
  action?: string;
  /** Erkin matn: savol yoki amal nomi. */
  q?: string;
  /** ISO sana (kiritilgan kun boshidan). */
  from?: string;
  /** ISO sana (kiritilgan kun oxirigacha). */
  to?: string;
};

export const HISTORY_ACTIONS = ["ask", "preview", "confirm", "export", "denied"] as const;

export type AiHistoryActionFilter = (typeof HISTORY_ACTIONS)[number];

export function isHistoryAction(value: unknown): value is AiHistoryActionFilter {
  return typeof value === "string" && (HISTORY_ACTIONS as readonly string[]).includes(value);
}

export function dayStart(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  date.setHours(0, 0, 0, 0);
  return date;
}

export function dayEnd(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  date.setHours(23, 59, 59, 999);
  return date;
}

/** Matn filtri: savol (`payload.question`) yoki amal nomi ichidan qidiradi. */
export function textConditions(q: string): Array<Record<string, unknown>> {
  const value = q.trim();
  if (!value) return [];
  return [
    { payload: { path: ["question"], string_contains: value } },
    { action: { contains: value, mode: "insensitive" } }
  ];
}

/**
 * Tarix uchun Prisma `where` sharti.
 *
 * @param actorUserId berilsa — faqat shu foydalanuvchi yozuvlari.
 */
export function buildAiHistoryWhere(
  tenantId: number,
  actorUserId: number | undefined,
  filters: AiHistoryFilters
): Record<string, unknown> {
  const from = dayStart(filters.from);
  const to = dayEnd(filters.to);
  const where: Record<string, unknown> = { tenant_id: tenantId, entity_type: "ai_assistant" };
  if (actorUserId) where.actor_user_id = actorUserId;
  if (isHistoryAction(filters.action)) where.action = `ai.${filters.action}`;
  if (from || to) where.created_at = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  const or = filters.q ? textConditions(filters.q) : [];
  if (or.length) where.OR = or;
  return where;
}

/** URL query’dan filtrlarni xavfsiz o‘qish. */
export function parseHistoryFilters(query: Record<string, unknown>): AiHistoryFilters {
  const str = (key: string) => {
    const raw = query[key];
    return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
  };
  const action = str("action");
  return {
    ...(isHistoryAction(action) ? { action } : {}),
    ...(str("q") ? { q: str("q") } : {}),
    ...(str("from") ? { from: str("from") } : {}),
    ...(str("to") ? { to: str("to") } : {})
  };
}
