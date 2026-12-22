import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { prisma } from "../../config/database";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ensureTenantContext } from "../../lib/tenant-context";
import { enrichScopedReportActor } from "../access/access-agent-scope";
import { ensureAnyPermission } from "../access/ensure-any-permission";
import { getAccessUser, jwtAccessVerify } from "../auth/auth.prehandlers";
import { listAssignmentHistory, visibleClientIdsForActor } from "./client-assignment-history.query";
import { restoreAssignmentHistory } from "./client-assignment-history.restore";

const VIEW = "clients.istoriya.view";
const RESTORE = "clients.istoriya.restore";
const DAY_MS = 86_400_000;

const listQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  actor_user_id: z.coerce.number().int().positive().optional(),
  agent_id: z.coerce.number().int().positive().optional(),
  change: z.enum(["removed", "added", "any"]).optional(),
  source: z.enum(["card", "group_processing", "import", "restore", "other"]).optional(),
  batch_id: z.string().max(64).optional(),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

const restoreBodySchema = z
  .object({
    history_ids: z.array(z.number().int().positive()).max(2000).optional(),
    batch_id: z.string().min(1).max(64).optional()
  })
  .refine((b) => (b.history_ids?.length ?? 0) > 0 || Boolean(b.batch_id), {
    message: "history_ids or batch_id"
  });

/** Kun chegaralari Toshkent vaqti (UTC+5) bo'yicha. */
function tashkentDayStart(ymd: string): Date {
  return new Date(Date.parse(`${ymd}T00:00:00+05:00`));
}

async function visibleIdsFor(request: FastifyRequest): Promise<number[] | null> {
  const tenantId = request.tenant!.id;
  const actor = await enrichScopedReportActor(tenantId, {
    userId: actorUserIdOrNull(request),
    role: getAccessUser(request).role ?? ""
  });
  return visibleClientIdsForActor(tenantId, actor);
}

export async function registerClientAssignmentHistoryRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/clients/assignment-history",
    { preHandler: [jwtAccessVerify] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      if (!(await ensureAnyPermission(request, reply, [VIEW]))) return;
      const parsed = listQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          "Request validation failed",
          zodValidationExtras(parsed.error)
        );
      }
      const { from, to, ...rest } = parsed.data;
      const result = await listAssignmentHistory(
        request.tenant!.id,
        {
          ...rest,
          from: tashkentDayStart(from),
          to: new Date(tashkentDayStart(to).getTime() + DAY_MS)
        },
        await visibleIdsFor(request)
      );
      return reply.send(result);
    }
  );

  for (const [path, dryRun] of [
    ["/api/:slug/clients/assignment-history/restore-preview", true],
    ["/api/:slug/clients/assignment-history/restore", false]
  ] as const) {
    app.post(
      path,
      { preHandler: [jwtAccessVerify], ...writeApiRateLimitRouteOpts },
      async (request, reply) => {
        if (!ensureTenantContext(request, reply)) return;
        if (!(await ensureAnyPermission(request, reply, [RESTORE]))) return;
        const parsed = restoreBodySchema.safeParse(request.body);
        if (!parsed.success) {
          return sendApiError(
            reply,
            request,
            400,
            "ValidationError",
            "Request validation failed",
            zodValidationExtras(parsed.error)
          );
        }
        const ids = parsed.data.batch_id
          ? (
              await prisma.clientAssignmentHistory.findMany({
                where: { tenant_id: request.tenant!.id, batch_id: parsed.data.batch_id },
                select: { id: true },
                take: 2000
              })
            ).map((r) => r.id)
          : (parsed.data.history_ids ?? []);
        const result = await restoreAssignmentHistory(
          request.tenant!.id,
          ids,
          await visibleIdsFor(request),
          actorUserIdOrNull(request),
          dryRun
        );
        return reply.send(result);
      }
    );
  }
}
