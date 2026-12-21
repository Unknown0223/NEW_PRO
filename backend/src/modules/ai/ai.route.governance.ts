/**
 * AI Assistant — boshqaruv marshrutlari: foydalanish tarixi.
 *
 * `GET /api/:slug/ai/history` — akkauntga bog‘langan yozuvlar. Oddiy
 * foydalanuvchi faqat o‘z amallarini ko‘radi (`scope: "mine"`), admin yoki
 * `assistant.history.view` / `audit.log.view` ruxsati borlar `mine=0` bilan
 * butun jamoani ko‘radi.
 */
import type { FastifyInstance } from "fastify";
import { ensureTenantContext } from "../../lib/tenant-context";
import { jwtAccessVerify } from "../../modules/auth/auth.prehandlers";
import { listAiHistory } from "./ai.history";
import { hasAssistantChat } from "./ai.assistant-access.pure";
import { ASSISTANT_HISTORY_VIEW } from "../access/permission-assistant-sections";
import { loadPermissionState } from "./ai.guard";
import { actorOf, bad } from "./ai.route.context";

export async function registerAiGovernanceRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/:slug/ai/history", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const state = await loadPermissionState(actor);
    if (!hasAssistantChat(state)) {
      return bad(reply, request, 403, "ForbiddenPermission", "Помощник ruxsati yo‘q");
    }
    const q = (request.query ?? {}) as Record<string, string | undefined>;
    const page = Math.max(1, Number(q.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.limit ?? 30) || 30));
    const canSeeAll =
      actor.role === "admin" ||
      state.unrestricted ||
      state.keys.has(ASSISTANT_HISTORY_VIEW) ||
      state.keys.has("audit.log.view") ||
      state.keys.has("audit.view");
    const mine = q.mine === "0" ? false : !canSeeAll;
    const scope = mine ? ("mine" as const) : ("all" as const);
    try {
      const result = await listAiHistory({
        tenantId: actor.tenantId,
        actorUserId: mine ? (actor.userId ?? undefined) : undefined,
        page,
        limit
      });
      return reply.send({ ...result, scope, canSeeAll });
    } catch {
      /* Audit jadvali bo‘lmasa ham yordamchi ishlashda davom etadi. */
      return reply.send({ items: [], total: 0, page, limit, scope, canSeeAll });
    }
  });
}
