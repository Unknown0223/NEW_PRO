/**
 * AI suhbatlari — HTTP marshrutlar.
 *
 * GET    /api/:slug/ai/conversations        — o‘z suhbatlari
 * POST   /api/:slug/ai/conversations        — yangi suhbat
 * GET    /api/:slug/ai/conversations/:id    — suhbat + xabarlar
 * POST   /api/:slug/ai/conversations/:id/messages — xabar qo‘shish
 * DELETE /api/:slug/ai/conversations/:id    — soft o‘chirish
 *
 * Barcha amallar faqat akkaunt egasiga tegishli (`user_id`).
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError } from "../../lib/api-error";
import { jwtAccessVerify, getAccessUser } from "../../modules/auth/auth.prehandlers";
import { loadPermissionState } from "./ai.guard";
import { hasAssistantChat } from "./ai.assistant-access.pure";
import { validateText, isRole } from "./ai.conversations.pure";
import {
  appendMessage,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations
} from "./ai.conversations";
import type { AiActor } from "./ai.types";

const CreateBody = z.object({ title: z.string().trim().max(120).optional() });
const MessageBody = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string(),
  answer: z.unknown().optional()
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

function idOf(request: FastifyRequest): number | null {
  const id = Number((request.params as { id?: string }).id);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export async function registerAiConversationRoutes(app: FastifyInstance): Promise<void> {
  const guard = async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<(AiActor & { userId: number }) | null> => {
    const actor = actorOf(request);
    if (!actor || actor.userId == null) {
      bad(reply, request, 401, "InvalidAccessUser");
      return null;
    }
    const state = await loadPermissionState(actor);
    if (!hasAssistantChat(state)) {
      bad(reply, request, 403, "ForbiddenPermission", "Yordamchi ruxsati yo‘q");
      return null;
    }
    return actor as AiActor & { userId: number };
  };

  app.get("/api/:slug/ai/conversations", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const items = await listConversations(actor.tenantId, actor.userId);
    return reply.send({ items, total: items.length });
  });

  app.post("/api/:slug/ai/conversations", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const parsed = CreateBody.safeParse(request.body ?? {});
    if (!parsed.success) return bad(reply, request, 400, "ValidationError", "Nom noto‘g‘ri");
    const conversation = await createConversation(actor.tenantId, actor.userId, parsed.data.title);
    return reply.code(201).send({ conversation });
  });

  app.get("/api/:slug/ai/conversations/:id", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const id = idOf(request);
    if (!id) return bad(reply, request, 400, "ValidationError", "Suhbat raqami noto‘g‘ri");
    const found = await getConversation(actor.tenantId, actor.userId, id);
    if (!found) return bad(reply, request, 404, "NotFound", "Suhbat topilmadi");
    return reply.send(found);
  });

  app.post(
    "/api/:slug/ai/conversations/:id/messages",
    { preHandler: [jwtAccessVerify] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      if (!ensureTenantContext(request, reply)) return;
      const actor = await guard(request, reply);
      if (!actor) return;
      const id = idOf(request);
      if (!id) return bad(reply, request, 400, "ValidationError", "Suhbat raqami noto‘g‘ri");
      const parsed = MessageBody.safeParse(request.body ?? {});
      if (!parsed.success || !isRole(parsed.data.role)) {
        return bad(reply, request, 400, "ValidationError", "Xabar shakli noto‘g‘ri");
      }
      const problem = validateText(parsed.data.text);
      if (problem) return bad(reply, request, 400, "ValidationError", problem);
      const saved = await appendMessage(actor.tenantId, actor.userId, id, {
        role: parsed.data.role,
        text: parsed.data.text.trim(),
        answer: parsed.data.answer
      });
      if (!saved) return bad(reply, request, 404, "NotFound", "Suhbat topilmadi yoki to‘lgan");
      return reply.code(201).send(saved);
    }
  );

  app.delete("/api/:slug/ai/conversations/:id", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    if (!ensureTenantContext(request, reply)) return;
    const actor = await guard(request, reply);
    if (!actor) return;
    const id = idOf(request);
    if (!id) return bad(reply, request, 400, "ValidationError", "Suhbat raqami noto‘g‘ri");
    const ok = await deleteConversation(actor.tenantId, actor.userId, id);
    if (!ok) return bad(reply, request, 404, "NotFound", "Suhbat topilmadi");
    return reply.send({ ok: true });
  });
}
