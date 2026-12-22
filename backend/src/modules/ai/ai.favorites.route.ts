/**
 * Sevimli so‘rovlar — HTTP marshrutlar (Faza 3.2).
 *
 * GET    /api/:slug/ai/favorites      — o‘z ro‘yxati
 * POST   /api/:slug/ai/favorites      — savolni saqlash (takrorlanmaydi)
 * DELETE /api/:slug/ai/favorites/:id  — o‘chirish
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError } from "../../lib/api-error";
import { prisma } from "../../config/database";
import { jwtAccessVerify, getAccessUser } from "../../modules/auth/auth.prehandlers";
import { loadPermissionState } from "./ai.guard";
import { hasAssistantChat } from "./ai.assistant-access.pure";
import {
  FAVORITE_MAX,
  canAddFavorite,
  favoriteLabel,
  isDuplicate,
  mapFavorite,
  validateFavorite
} from "./ai.favorites.pure";
import type { AiActor } from "./ai.types";

const CreateBody = z.object({
  question: z.string(),
  label: z.string().trim().max(80).optional()
});

function actorOf(request: FastifyRequest): AiActor | null {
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

function bad(reply: FastifyReply, request: FastifyRequest, status: number, code: string, message?: string) {
  return sendApiError(reply, request, status, code, message);
}

export async function registerAiFavoriteRoutes(app: FastifyInstance): Promise<void> {
  const guard = async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<(AiActor & { userId: number }) | null> => {
    const actor = actorOf(request);
    if (!actor || !actor.userId) {
      bad(reply, request, 401, "InvalidAccessUser");
      return null;
    }
    const state = await loadPermissionState(actor);
    if (!hasAssistantChat(state)) {
      bad(reply, request, 403, "ForbiddenPermission", "Yordamchi ruxsati yo‘q");
      return null;
    }
    return { ...actor, userId: actor.userId };
  };

  app.get("/api/:slug/ai/favorites", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const rows = await prisma.aiFavorite.findMany({
      where: { tenant_id: actor.tenantId, user_id: actor.userId },
      orderBy: { created_at: "desc" },
      take: FAVORITE_MAX,
      select: { id: true, label: true, question: true, created_at: true }
    });
    return reply.send({ items: rows.map(mapFavorite) });
  });

  app.post("/api/:slug/ai/favorites", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const parsed = CreateBody.safeParse(request.body ?? {});
    if (!parsed.success) return bad(reply, request, 400, "ValidationError", "So‘rov shakli noto‘g‘ri");
    const problem = validateFavorite(parsed.data.question);
    if (problem) return bad(reply, request, 400, "ValidationError", problem);

    const existing = await prisma.aiFavorite.findMany({
      where: { tenant_id: actor.tenantId, user_id: actor.userId },
      select: { id: true, question: true }
    });
    const limitProblem = canAddFavorite(existing.length);
    if (limitProblem) return bad(reply, request, 409, "LimitReached", limitProblem);
    if (isDuplicate(existing, parsed.data.question)) {
      return bad(reply, request, 409, "AlreadySaved", "Bu savol allaqachon saqlangan");
    }

    const row = await prisma.aiFavorite.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.userId,
        label: favoriteLabel(parsed.data.question, parsed.data.label),
        question: parsed.data.question.trim()
      },
      select: { id: true, label: true, question: true, created_at: true }
    });
    return reply.code(201).send({ favorite: mapFavorite(row) });
  });

  app.delete("/api/:slug/ai/favorites/:id", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const id = Number((request.params as { id?: string }).id);
    if (!Number.isFinite(id) || id < 1) return bad(reply, request, 400, "ValidationError", "Raqam noto‘g‘ri");
    const { count } = await prisma.aiFavorite.deleteMany({
      where: { id, tenant_id: actor.tenantId, user_id: actor.userId }
    });
    if (!count) return bad(reply, request, 404, "NotFound", "So‘rov topilmadi");
    return reply.send({ ok: true });
  });
}
