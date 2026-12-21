/**
 * AI Assistant — marshrutlar uchun umumiy yordamchilar.
 *
 * `actorOf` (JWT → actor), `bad` (xato javobi), `limitsOf` (rol chegaralari)
 * va `takeQuota` (kunlik hisob) — `ai.route.ts` hamda
 * `ai.route.governance.ts` ikkalasi ishlatadi.
 */
import type { FastifyReply, FastifyRequest } from "fastify";
import { sendApiError } from "../../lib/api-error";
import { getAccessUser } from "../../modules/auth/auth.prehandlers";
import {
  limitsFromEnv,
  quotaMessage,
  quotaState,
  resolveLimits,
  type AiLimitPolicy,
  type AiUsageKind,
  type QuotaState
} from "./ai.limits";
import { consumeQuota } from "./ai.quota";
import { loadTenantLimits } from "./ai.limits.store";
import { auditAi } from "./ai.audit";
import type { AiActor } from "./ai.types";

/**
 * Joriy rol uchun kunlik chegaralar.
 *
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
  /* Akkaunt aniqlanmasa — bloklamaymiz (403/401 yuqorida tekshiriladi). */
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

export function actorOf(request: FastifyRequest): AiActor | null {
  const user = getAccessUser(request);
  const sub = Number(user.sub);
  if (!Number.isFinite(sub) || sub < 1) return null;
  return {
    userId: sub,
    tenantId: user.tenantId,
    tenantSlug: user.tenantSlug ?? (request.params as { slug: string }).slug,
    role: user.role,
    login: user.login,
    authorization: (request.headers.authorization as string) ?? ""
  };
}

/** Xato javobi (marshrutlarda qisqa yozuv uchun). */
export function bad(
  reply: FastifyReply,
  request: FastifyRequest,
  status: number,
  code: string,
  message?: string
) {
  return sendApiError(reply, request, status, code, message);
}
