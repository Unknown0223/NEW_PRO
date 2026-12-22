/**
 * Kvota oshirish so‘rovlari — HTTP marshrutlar (Faza 2.2).
 *
 * POST /api/:slug/ai/quota-requests            — xodim so‘rov yuboradi
 * GET  /api/:slug/ai/quota-requests            — ro‘yxat (o‘zi yoki jamoa)
 * POST /api/:slug/ai/quota-requests/:id/decision — admin tasdiqlaydi/rad etadi
 *
 * Tasdiqlash `settings.ai_assistant.update` ruxsatini talab qiladi va
 * `ai_user_limits` ga 30 kunlik shaxsiy chegara yozadi.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError } from "../../lib/api-error";
import { prisma } from "../../config/database";
import { jwtAccessVerify, getAccessUser } from "../../modules/auth/auth.prehandlers";
import { loadPermissionState } from "./ai.guard";
import { hasAssistantChat } from "./ai.assistant-access.pure";
import { limitsOf } from "./ai.quota.gate";
import { saveUserLimit } from "./ai.user.limits";
import { mapQuotaRequest, requestExpiry, validateQuotaRequest } from "./ai.quota.requests.pure";
import { appendTenantAuditEvent } from "../../lib/tenant-audit";
import type { AiUsageKind } from "./ai.limits";
import type { AiActor } from "./ai.types";

const CreateBody = z.object({
  kind: z.enum(["ask", "write", "voice", "export"]),
  requestedLimit: z.coerce.number(),
  note: z.string().trim().max(300).optional()
});

const DecisionBody = z.object({ decision: z.enum(["approve", "reject"]) });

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

export async function registerAiQuotaRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/:slug/ai/quota-requests", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const state = await loadPermissionState(actor);
    if (!hasAssistantChat(state)) {
      return bad(reply, request, 403, "ForbiddenPermission", "Yordamchi ruxsati yo‘q");
    }
    const parsed = CreateBody.safeParse(request.body ?? {});
    if (!parsed.success) return bad(reply, request, 400, "ValidationError", "So‘rov shakli noto‘g‘ri");
    const userId = actor.userId;
    if (!userId) return bad(reply, request, 401, "InvalidAccessUser");

    const limits = await limitsOf(actor.tenantId, actor.role, userId);
    const kind = parsed.data.kind as AiUsageKind;
    const currentLimit = limits[kind];
    const problem = validateQuotaRequest({
      kind,
      requestedLimit: parsed.data.requestedLimit,
      currentLimit
    });
    if (problem) return bad(reply, request, 400, "ValidationError", problem);

    const existing = await prisma.aiQuotaRequest.findFirst({
      where: { tenant_id: actor.tenantId, user_id: userId, status: "pending" },
      select: { id: true }
    });
    if (existing) {
      return bad(reply, request, 409, "AlreadyRequested", "Sizda allaqachon kutilayotgan so‘rov bor");
    }

    const row = await prisma.aiQuotaRequest.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: userId,
        kind,
        current_limit: currentLimit,
        requested_limit: Math.round(Number(parsed.data.requestedLimit)),
        note: parsed.data.note ?? null
      },
      select: {
        id: true,
        kind: true,
        current_limit: true,
        requested_limit: true,
        note: true,
        status: true,
        decided_by: true,
        decided_at: true,
        created_at: true
      }
    });
    void appendTenantAuditEvent({
      tenantId: actor.tenantId,
      actorUserId: actor.userId,
      entityType: "ai_assistant",
      entityId: String(row.id),
      action: "ai.quota.request",
      payload: { kind, currentLimit, requestedLimit: row.requested_limit }
    });
    return reply.code(201).send({ request: mapQuotaRequest(row) });
  });

  app.get("/api/:slug/ai/quota-requests", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const state = await loadPermissionState(actor);
    const canDecide = state.unrestricted || state.keys.has("settings.ai_assistant.update");
    const query = request.query as { status?: string };
    const status = query.status === "approved" || query.status === "rejected" ? query.status : "pending";
    if (!canDecide && !actor.userId) return reply.send({ items: [], canDecide });
    const rows = await prisma.aiQuotaRequest.findMany({
      where: {
        tenant_id: actor.tenantId,
        status,
        ...(canDecide ? {} : { user_id: actor.userId ?? undefined })
      },
      orderBy: { created_at: "desc" },
      take: 100,
      select: {
        id: true,
        kind: true,
        current_limit: true,
        requested_limit: true,
        note: true,
        status: true,
        decided_by: true,
        decided_at: true,
        created_at: true,
        user_id: true
      }
    });
    const users = await prisma.user.findMany({
      where: { tenant_id: actor.tenantId, id: { in: [...new Set(rows.map((row) => row.user_id))] } },
      select: { id: true, login: true }
    });
    const userById = new Map(users.map((user) => [user.id, user]));
    return reply.send({
      items: rows.map((row) => mapQuotaRequest({ ...row, user: userById.get(row.user_id) ?? null })),
      canDecide
    });
  });

  app.post(
    "/api/:slug/ai/quota-requests/:id/decision",
    { preHandler: [jwtAccessVerify] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const actor = actorOf(request);
      if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
      const state = await loadPermissionState(actor);
      if (!(state.unrestricted || state.keys.has("settings.ai_assistant.update"))) {
        return bad(reply, request, 403, "ForbiddenPermission", "Tasdiqlash ruxsati yo‘q");
      }
      const id = Number((request.params as { id?: string }).id);
      if (!Number.isFinite(id) || id < 1) return bad(reply, request, 400, "ValidationError", "So‘rov raqami noto‘g‘ri");
      const parsed = DecisionBody.safeParse(request.body ?? {});
      if (!parsed.success) return bad(reply, request, 400, "ValidationError", "Qaror shakli noto‘g‘ri");

      const current = await prisma.aiQuotaRequest.findFirst({
        where: { id, tenant_id: actor.tenantId, status: "pending" },
        select: {
          id: true,
          user_id: true,
          kind: true,
          current_limit: true,
          requested_limit: true,
          note: true,
          status: true,
          created_at: true
        }
      });
      if (!current) return bad(reply, request, 404, "NotFound", "Kutilayotgan so‘rov topilmadi");

      const approve = parsed.data.decision === "approve";
      const updated = await prisma.aiQuotaRequest.update({
        where: { id: current.id },
        data: {
          status: approve ? "approved" : "rejected",
          decided_by: actor.userId,
          decided_at: new Date()
        },
        select: {
          id: true,
          kind: true,
          current_limit: true,
          requested_limit: true,
          note: true,
          status: true,
          decided_by: true,
          decided_at: true,
          created_at: true,
          user: { select: { id: true, login: true } }
        }
      });

      if (approve) {
        await saveUserLimit({
          tenantId: actor.tenantId,
          userId: current.user_id,
          kind: current.kind as AiUsageKind,
          limit: current.requested_limit,
          expiresAt: requestExpiry()
        });
      }
      void appendTenantAuditEvent({
        tenantId: actor.tenantId,
        actorUserId: actor.userId,
        entityType: "ai_assistant",
        entityId: String(current.id),
        action: approve ? "ai.quota.approve" : "ai.quota.reject",
        payload: {
          userId: current.user_id,
          kind: current.kind,
          requestedLimit: current.requested_limit,
          approved: approve
        }
      });
      return reply.send({ request: mapQuotaRequest(updated) });
    }
  );
}
