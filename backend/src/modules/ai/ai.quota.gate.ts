/**
 * AI Assistant — kunlik chegara gate’i (marshrutlar uchun).
 *
 * `limitsOf` — joriy rol uchun yakuniy chegaralar.
 * `takeQuota` — hisobni oshiradi; chegara tugagan bo‘lsa 429 yuboradi va `null` qaytaradi.
 */
import type { FastifyReply, FastifyRequest } from "fastify";
import { sendApiError } from "../../lib/api-error";
import {
  limitsFromEnv,
  quotaMessage,
  quotaState,
  resolveLimits,
  type AiLimitPolicy,
  type AiUsageKind,
  type QuotaState
} from "./ai.limits";
import { loadTenantLimits, loadTenantMonthly, loadTenantPlan } from "./ai.limits.store";
import { loadUserLimits } from "./ai.user.limits";
import { consumeQuota, peekQuota } from "./ai.quota";
import {
  isNearLimit,
  quotaWarnText,
  resolveMonthlyLimit,
  type QuotaKind
} from "./ai.quota.pure";
import { auditAi } from "./ai.audit";
import { recordQuotaDenied, recordQuotaUsed } from "./ai.metrics";
import type { AiActor } from "./ai.types";

/**
 * Manba tartibi: tenant sozlamasi («Sozlamalar → AI yordamchi») →
 * `AI_DAILY_*` env (faqat toraytiradi) → rol koeffitsiyenti.
 */
export async function limitsOf(
  tenantId: number,
  role: string,
  userId?: number | null
): Promise<AiLimitPolicy> {
  const [tenant, plan, personal] = await Promise.all([
    loadTenantLimits(tenantId),
    loadTenantPlan(tenantId),
    userId ? loadUserLimits(tenantId, userId) : Promise.resolve(null)
  ]);
  const limits = resolveLimits({ role, tenant, env: limitsFromEnv(), plan });
  /* Shaxsiy chegara (tasdiqlangan so‘rov) — rol/tarif chegarasini almashtiradi. */
  if (personal) {
    for (const kind of ["ask", "write", "voice", "export"] as AiUsageKind[]) {
      const value = personal[kind];
      if (value !== undefined) limits[kind] = value;
    }
  }
  return limits;
}

/**
 * Oylik chegaralar: sozlamadagi `monthly` yoki kunlik × 30.
 * Shaxsiy oylik chegara bo‘lsa — o‘sha (agar sozlangan bo‘lsa).
 */
export async function monthlyLimitsOf(
  tenantId: number,
  role: string,
  userId?: number | null
): Promise<AiLimitPolicy> {
  const [daily, monthly] = await Promise.all([limitsOf(tenantId, role, userId), loadTenantMonthly(tenantId)]);
  const out = {} as AiLimitPolicy;
  for (const kind of ["ask", "write", "voice", "export"] as AiUsageKind[]) {
    out[kind] = resolveMonthlyLimit(daily[kind], monthly?.[kind]);
  }
  return out;
}

/**
 * Kvotani hisobga oladi. Chegara tugagan bo‘lsa — 429 yuboradi va `null`
 * qaytaradi (chaqiruvchi `return` qiladi).
 */
export async function takeQuota(
  request: FastifyRequest,
  reply: FastifyReply,
  actor: AiActor,
  kind: AiUsageKind,
  lang: "uz" | "ru" | "en" = "uz"
): Promise<QuotaState | null> {
  const [limits, monthly] = await Promise.all([
    limitsOf(actor.tenantId, actor.role, actor.userId),
    monthlyLimitsOf(actor.tenantId, actor.role, actor.userId)
  ]);
  const limit = limits[kind];
  /* Akkaunt aniqlanmasa — bloklamaymiz (401 yuqorida tekshiriladi). */
  if (!actor.userId) return quotaState(kind, 0, limit);

  /* Oylik chegara (Faza 2.1): avval oy, keyin kun hisoblanadi. */
  const monthLimit = monthly[kind];
  const monthState = await peekQuota({
    tenantId: actor.tenantId,
    userId: actor.userId,
    kind,
    limit: monthLimit,
    scope: "month"
  });
  if (monthState.used >= monthState.limit && monthState.limit > 0) {
    void auditAi({
      actor,
      action: "denied",
      intent: "quota",
      tools: [`quota.month.${kind}`],
      denied: [{ tool: `quota.month.${kind}`, reason: "oylik chegara tugadi" }],
      status: "quota",
      detail: { quota: true, period: "month", kind, limit: monthState.limit, used: monthState.used }
    });
    reply.header("X-AI-Quota-Month-Limit", String(monthState.limit));
    recordQuotaDenied(kind, "month");
    sendApiError(
      reply,
      request,
      429,
      "AiQuotaExceeded",
      lang === "ru"
        ? `Месячный лимит исчерпан: ${monthState.limit}. Обратитесь к администратору.`
        : `Oylik chegara tugadi: ${monthState.limit} ta. Administratorga murojaat qiling.`
    );
    return null;
  }
  reply.header("X-AI-Quota-Month-Limit", String(monthLimit));

  const state = await consumeQuota({
    tenantId: actor.tenantId,
    userId: actor.userId,
    kind,
    limit
  });
  if (state.allowed) {
    /* Kun hisobi o‘tdi — oyni ham oshiramiz (TTL oy oxirigacha). */
    await consumeQuota({
      tenantId: actor.tenantId,
      userId: actor.userId,
      kind,
      limit: monthLimit,
      scope: "month"
    });
  }
  reply.header("X-AI-Quota-Limit", String(state.limit));
  reply.header("X-AI-Quota-Remaining", String(state.remaining));
  if (state.allowed && isNearLimit(state.used, state.limit)) {
    /* 80% dan oshdi — javob sarlavhasida va UI’da ko‘rinadi. */
    reply.header("X-AI-Quota-Warn", quotaWarnText(kind as QuotaKind, state.used, state.limit, lang));
  }
  if (!state.allowed) {
    /* Tarixda ham qoladi: kim qaysi chegaraga urilgani ko‘rinadi. */
    void auditAi({
      actor,
      action: "denied",
      intent: "quota",
      tools: [`quota.${kind}`],
      denied: [{ tool: `quota.${kind}`, reason: "kunlik chegara tugadi" }],
      status: "quota",
      detail: { quota: true, kind, limit: state.limit, used: state.used }
    });
    recordQuotaDenied(kind, "day");
    sendApiError(reply, request, 429, "AiQuotaExceeded", quotaMessage(kind, state.limit, lang));
    return null;
  }
  return state;
}

/** Bitta tur uchun sarf holati (capabilities / UI indikatori uchun). */
export type QuotaUsage = {
  kind: AiUsageKind;
  used: number;
  limit: number;
  remaining: number;
  percent: number;
  nearLimit: boolean;
};

/**
 * Joriy foydalanuvchi uchun to‘liq manzara: chegaralar, sarf, ogohlantirish.
 * `userId` yo‘q bo‘lsa `usage` — `null` (faqat limitlar qaytadi).
 */
export async function quotaSnapshot(
  tenantId: number,
  role: string,
  userId: number | null | undefined
): Promise<{
  limits: AiLimitPolicy;
  monthly: AiLimitPolicy;
  usage: Record<AiUsageKind, QuotaUsage> | null;
  monthUsage: Record<AiUsageKind, QuotaUsage> | null;
  warnings: Array<{ kind: AiUsageKind; text: string }>;
}> {
  const limits = await limitsOf(tenantId, role, userId);
  const monthly = await monthlyLimitsOf(tenantId, role, userId);
  const kinds: AiUsageKind[] = ["ask", "write", "voice", "export"];
  if (!userId) return { limits, monthly, usage: null, monthUsage: null, warnings: [] };
  const states = await Promise.all(
    kinds.map((kind) =>
      peekQuota({ tenantId, userId, kind, limit: limits[kind] }).then((state) => [kind, state] as const)
    )
  );
  const monthStates = await Promise.all(
    kinds.map((kind) =>
      peekQuota({ tenantId, userId, kind, limit: monthly[kind], scope: "month" }).then(
        (state) => [kind, state] as const
      )
    )
  );
  const usage = {} as Record<AiUsageKind, QuotaUsage>;
  const monthUsage = {} as Record<AiUsageKind, QuotaUsage>;
  const warnings: Array<{ kind: AiUsageKind; text: string }> = [];
  for (const [kind, state] of monthStates) {
    const percent =
      state.limit > 0 ? Math.min(100, Math.round((state.used / state.limit) * 100)) : 100;
    monthUsage[kind] = {
      kind,
      used: state.used,
      limit: state.limit,
      remaining: state.remaining,
      percent,
      nearLimit: isNearLimit(state.used, state.limit)
    };
  }
  for (const [kind, state] of states) {
    const percent = state.limit > 0 ? Math.min(100, Math.round((state.used / state.limit) * 100)) : 100;
    const nearLimit = isNearLimit(state.used, state.limit);
    usage[kind] = {
      kind,
      used: state.used,
      limit: state.limit,
      remaining: state.remaining,
      percent,
      nearLimit
    };
    recordQuotaUsed(kind, state.used, "day");
    if (nearLimit) warnings.push({ kind, text: quotaWarnText(kind as QuotaKind, state.used, state.limit, "uz") });
  }
  return { limits, monthly, usage, monthUsage, warnings };
}
