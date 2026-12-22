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
import { loadTenantLimits } from "./ai.limits.store";
import { consumeQuota, peekQuota } from "./ai.quota";
import { isNearLimit, quotaWarnText, type QuotaKind } from "./ai.quota.pure";
import { auditAi } from "./ai.audit";
import type { AiActor } from "./ai.types";

/**
 * Manba tartibi: tenant sozlamasi («Sozlamalar → AI yordamchi») →
 * `AI_DAILY_*` env (faqat toraytiradi) → rol koeffitsiyenti.
 */
export async function limitsOf(tenantId: number, role: string): Promise<AiLimitPolicy> {
  const tenant = await loadTenantLimits(tenantId);
  return resolveLimits({ role, tenant, env: limitsFromEnv() });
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
  const limit = (await limitsOf(actor.tenantId, actor.role))[kind];
  /* Akkaunt aniqlanmasa — bloklamaymiz (401 yuqorida tekshiriladi). */
  if (!actor.userId) return quotaState(kind, 0, limit);
  const state = await consumeQuota({
    tenantId: actor.tenantId,
    userId: actor.userId,
    kind,
    limit
  });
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
  usage: Record<AiUsageKind, QuotaUsage> | null;
  warnings: Array<{ kind: AiUsageKind; text: string }>;
}> {
  const limits = await limitsOf(tenantId, role);
  const kinds: AiUsageKind[] = ["ask", "write", "voice", "export"];
  if (!userId) return { limits, usage: null, warnings: [] };
  const states = await Promise.all(
    kinds.map((kind) =>
      peekQuota({ tenantId, userId, kind, limit: limits[kind] }).then((state) => [kind, state] as const)
    )
  );
  const usage = {} as Record<AiUsageKind, QuotaUsage>;
  const warnings: Array<{ kind: AiUsageKind; text: string }> = [];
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
    if (nearLimit) warnings.push({ kind, text: quotaWarnText(kind as QuotaKind, state.used, state.limit, "uz") });
  }
  return { limits, usage, warnings };
}
