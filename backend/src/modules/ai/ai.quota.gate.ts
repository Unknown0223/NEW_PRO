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
import { consumeQuota } from "./ai.quota";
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
