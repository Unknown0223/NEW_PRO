/**
 * AI Assistant — foydalanish chegaralari (pure).
 *
 * Har bir foydalanuvchi yordamchidan **belgilangan chegara** ichida
 * foydalanadi. Chegara rolga bog‘liq: admin uchun keng, agent uchun tor.
 * Kunduzlik (Asia/Tashkent) hisob — kechqurun 00:00 da yangilanadi.
 *
 * Chegaralar env bilan global toraytirilishi mumkin:
 *   AI_DAILY_ASK_LIMIT, AI_DAILY_WRITE_LIMIT, AI_DAILY_VOICE_LIMIT,
 *   AI_DAILY_EXPORT_LIMIT
 */

export type AiUsageKind = "ask" | "write" | "voice" | "export";

export type AiLimitPolicy = Record<AiUsageKind, number>;

export const DEFAULT_LIMITS: AiLimitPolicy = {
  ask: 300,
  write: 60,
  voice: 200,
  export: 40
};

/** Rol bo‘yicha koeffitsiyent (admin — deyarli cheksiz). */
const ROLE_FACTOR: Record<string, number> = {
  admin: 30,
  operator: 2,
  supervisor: 2,
  manager: 2,
  access_manager: 2
};

/** Self-service rollar — eng tor chegara. */
const SELF_SCOPED = new Set(["agent", "expeditor", "collector", "auditor", "skladchik"]);

/** Rol uchun chegara (env override bilan). */
export function limitsForRole(
  role: string,
  env: Partial<Record<AiUsageKind, number>> = {}
): AiLimitPolicy {
  const normalized = String(role ?? "").toLowerCase();
  const factor = SELF_SCOPED.has(normalized) ? 0.5 : (ROLE_FACTOR[normalized] ?? 1);
  const limits = {} as AiLimitPolicy;
  for (const kind of ["ask", "write", "voice", "export"] as AiUsageKind[]) {
    const base = DEFAULT_LIMITS[kind];
    const fromEnv = env[kind];
    const effective = fromEnv !== undefined && fromEnv > 0 ? Math.min(base, fromEnv) : base;
    limits[kind] = Math.max(5, Math.round(effective * factor));
  }
  return limits;
}

/** Env’dan chegara override’larini o‘qiydi. */
export function limitsFromEnv(
  source: Record<string, string | undefined> = process.env
): Partial<Record<AiUsageKind, number>> {
  const map: Record<AiUsageKind, string> = {
    ask: "AI_DAILY_ASK_LIMIT",
    write: "AI_DAILY_WRITE_LIMIT",
    voice: "AI_DAILY_VOICE_LIMIT",
    export: "AI_DAILY_EXPORT_LIMIT"
  };
  const out: Partial<Record<AiUsageKind, number>> = {};
  for (const kind of Object.keys(map) as AiUsageKind[]) {
    const raw = source[map[kind]];
    if (!raw) continue;
    const value = Number(raw);
    if (Number.isFinite(value) && value > 0) out[kind] = Math.floor(value);
  }
  return out;
}

/** Toshkent bo‘yicha kun kaliti (`YYYY-MM-DD`). */
export function usageDayKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * Kun tugashiga qadar soniyalar (Redis TTL uchun).
 * Tashkent — UTC+5 (yozgi vaqt yo‘q), shuning uchun hisob oddiy.
 */
export function secondsUntilDayEnd(now: Date = new Date()): number {
  const key = usageDayKey(now);
  const [year, month, day] = key.split("-").map(Number);
  const nextMidnightUtc =
    Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + 1, 0, 0, 0) - 5 * 60 * 60 * 1000;
  return Math.max(60, Math.floor((nextMidnightUtc - now.getTime()) / 1000));
}

export type QuotaState = {
  kind: AiUsageKind;
  used: number;
  limit: number;
  remaining: number;
  /** Mahalliy (Toshkent) yarim tunga qadar soniya. */
  resetIn: number;
  /** `used <= limit` — yana ishlatish mumkinmi. */
  allowed: boolean;
};

/** Chegara holatini yasaydi (used → remaining). */
export function quotaState(
  kind: AiUsageKind,
  used: number,
  limit: number,
  now: Date = new Date()
): QuotaState {
  const safeUsed = Math.max(0, Math.floor(used));
  const safeLimit = Math.max(0, Math.floor(limit));
  return {
    kind,
    used: safeUsed,
    limit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
    resetIn: secondsUntilDayEnd(now),
    allowed: safeUsed <= safeLimit
  };
}

/** Chegara tugaganda ko‘rsatiladigan matn (uz/ru/en). */
export function quotaMessage(
  kind: AiUsageKind,
  limit: number,
  lang: "uz" | "ru" | "en" = "uz"
): string {
  const labels: Record<AiUsageKind, Record<"uz" | "ru" | "en", string>> = {
    ask: { uz: "savol", ru: "вопросов", en: "questions" },
    write: { uz: "tasdiqlangan amal", ru: "подтверждённых действий", en: "confirmed actions" },
    voice: { uz: "ovozli buyruq", ru: "голосовых команд", en: "voice commands" },
    export: { uz: "eksport", ru: "экспортов", en: "exports" }
  };
  const text: Record<"uz" | "ru" | "en", string> = {
    uz: `Bugungi chegara tugadi: ${limit} ta ${labels[kind].uz}. Ertaga 00:00 da yangilanadi. Zarur bo‘lsa administratorga murojaat qiling.`,
    ru: `Дневной лимит исчерпан: ${limit} ${labels[kind].ru}. Лимит обновится завтра в 00:00. Обратитесь к администратору.`,
    en: `Daily limit reached: ${limit} ${labels[kind].en}. It resets at 00:00 tomorrow. Ask your administrator.`
  };
  return text[lang];
}
