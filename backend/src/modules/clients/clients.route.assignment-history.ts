import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { env } from "../../config/env";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ensureTenantContext } from "../../lib/tenant-context";
import { enrichScopedReportActor } from "../access/access-agent-scope";
import { ensureAnyPermission } from "../access/ensure-any-permission";
import { resolveUserPermissionKeys } from "../access/rbac.service";
import { getAccessUser, jwtAccessVerify } from "../auth/auth.prehandlers";
import { listAssignmentHistory, visibleClientIdsForActor } from "./client-assignment-history.query";
import { restoreAssignmentHistory } from "./client-assignment-history.restore";
import { HISTORY_SECTIONS } from "./client-history-sections.pure";

const VIEW = "clients.istoriya.view";
const RESTORE = "clients.istoriya.restore";
const DAY_MS = 86_400_000;
const MAX_IDS = 2000;
const MAX_BATCHES = 200;

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const listQuerySchema = z.object({
  from: ymd,
  to: ymd,
  actor_user_id: z.coerce.number().int().positive().optional(),
  agent_id: z.coerce.number().int().positive().optional(),
  change: z.enum(["removed", "added", "any"]).optional(),
  section: z.enum(HISTORY_SECTIONS).optional(),
  source: z.enum(["card", "group_processing", "import", "restore", "other"]).optional(),
  client_id: z.coerce.number().int().positive().optional(),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

const restoreBodySchema = z
  .object({
    history_ids: z.array(z.number().int().positive()).max(MAX_IDS).optional(),
    batch_ids: z.array(z.string().min(1).max(64)).max(MAX_BATCHES).optional()
  })
  .refine((b) => (b.history_ids?.length ?? 0) > 0 || (b.batch_ids?.length ?? 0) > 0, {
    message: "history_ids or batch_ids is required"
  });

/** Kun chegaralari Toshkent vaqti (UTC+5) bo'yicha. */
function tashkentDayStart(ymdText: string): Date {
  return new Date(Date.parse(`${ymdText}T00:00:00+05:00`));
}

async function visibleIdsFor(request: FastifyRequest): Promise<number[] | null> {
  const tenantId = request.tenant!.id;
  const actor = await enrichScopedReportActor(tenantId, {
    userId: actorUserIdOrNull(request),
    role: getAccessUser(request).role ?? ""
  });
  return visibleClientIdsForActor(tenantId, actor);
}

/** Bo'lim ruxsatlarini tekshirish: admin yoki RBAC o'chiq bo'lsa — hammasi ruxsat. */
async function permissionChecker(request: FastifyRequest): Promise<(key: string) => boolean> {
  const user = getAccessUser(request);
  const userId = Number(user.sub);
  if (env.RBAC_ENFORCE_PERMISSIONS !== "1" || user.role === "admin") return () => true;
  if (!Number.isInteger(userId) || userId < 1) return () => true;
  const keys = await resolveUserPermissionKeys(user.tenantId, userId, user.role);
  return (key) => keys.has(key);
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
        const result = await restoreAssignmentHistory({
          tenantId: request.tenant!.id,
          scope: { ids: parsed.data.history_ids ?? [], batchIds: parsed.data.batch_ids ?? [] },
          visibleIds: await visibleIdsFor(request),
          canEdit: await permissionChecker(request),
          actorUserId: actorUserIdOrNull(request),
          dryRun
        });
        return reply.send(result);
      }
    );
  }
}
