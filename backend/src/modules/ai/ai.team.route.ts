/**
 * Jamoa sarfi — HTTP marshrut (Faza 3.1).
 *
 * GET /api/:slug/ai/team-usage?days=7|30
 *
 * `assistant.history.view` ruxsati kerak (admin/o‘rinbosar). Natija:
 * umumiy sonlar, xodimlar bo‘yicha jadval va kunlik dinamika.
 */
import type { FastifyInstance } from "fastify";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError } from "../../lib/api-error";
import { prisma } from "../../config/database";
import { jwtAccessVerify, getAccessUser } from "../../modules/auth/auth.prehandlers";
import { loadPermissionState } from "./ai.guard";
import { aggregateTeamUsage } from "./ai.team-usage.pure";
import type { AiActor } from "./ai.types";

function actorOf(request: Parameters<typeof getAccessUser>[0]): AiActor | null {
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

export async function registerAiTeamRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/:slug/ai/team-usage", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return sendApiError(reply, request, 401, "InvalidAccessUser");
    const state = await loadPermissionState(actor);
    if (!(state.unrestricted || state.keys.has("assistant.history.view"))) {
      return sendApiError(reply, request, 403, "ForbiddenPermission", "Jamoani ko‘rish ruxsati yo‘q");
    }
    const query = request.query as { days?: string };
    const days = query.days === "7" ? 7 : 30;
    const since = new Date(Date.now() - days * 86_400_000);

    const rows = await prisma.tenantAuditEvent.findMany({
      where: {
        tenant_id: actor.tenantId,
        entity_type: "ai_assistant",
        action: { in: ["ai.ask", "ai.confirm", "ai.export", "ai.denied"] },
        created_at: { gte: since }
      },
      orderBy: { created_at: "desc" },
      take: 5000,
      select: {
        action: true,
        actor_user_id: true,
        created_at: true,
        actor: { select: { login: true } }
      }
    });

    const usage = aggregateTeamUsage(
      rows.map((row) => ({
        actorId: row.actor_user_id,
        login: row.actor?.login ?? null,
        action: row.action,
        createdAt: row.created_at.toISOString()
      })),
      { days }
    );
    return reply.send({ period: { days, from: since.toISOString() }, ...usage });
  });
}
