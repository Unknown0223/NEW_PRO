import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { getAccessUser } from "../auth/auth.prehandlers";
import { createReportRouteGuards } from "./reports.route.shared";
import { dailyKpiOverviewQuerySchema } from "../plans/plans.daily-kpi.schema";
import { resolveDailyKpiAllowedAgentIds } from "../plans/plans.daily-kpi.scope";
import {
  getPlanAgentsPivotDataset,
  getPlanAgentsPivotFilterOptions
} from "./plan-agents-pivot-report.dataset";

const anchorSchema = z.object({
  from: z.string().trim().optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional()
});

function monthYearFromQuery(q: Record<string, string | undefined>) {
  const parsed = anchorSchema.safeParse(q);
  if (parsed.success && parsed.data.month && parsed.data.year) {
    return { month: parsed.data.month, year: parsed.data.year };
  }
  const from = q.from?.trim();
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    const [ys, ms] = from.split("-");
    return { month: Number(ms), year: Number(ys) };
  }
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

export function registerPlanAgentsPivotReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler } = guards;

  app.get("/api/:slug/reports/plan-agents/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const data = await getPlanAgentsPivotFilterOptions(request.tenant!.id);
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/plan-agents/dataset", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const raw = request.query as Record<string, string | undefined>;
    const { month, year } = monthYearFromQuery(raw);
    const merged = { ...raw, month: String(month), year: String(year) };
    const parsed = dailyKpiOverviewQuerySchema.safeParse(merged);
    if (!parsed.success) {
      return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
    }
    const jwtUser = getAccessUser(request);
    const allowed = await resolveDailyKpiAllowedAgentIds(request.tenant!.id, {
      userId: actorUserIdOrNull(request),
      role: jwtUser?.role ?? ""
    });
    const data = await getPlanAgentsPivotDataset(request.tenant!.id, parsed.data, allowed);
    return reply.send({ data });
  });
}