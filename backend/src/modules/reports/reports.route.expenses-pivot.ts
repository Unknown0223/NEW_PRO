import type { FastifyInstance } from "fastify";
import { ensureTenantContext } from "../../lib/tenant-context";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { getAccessUser, jwtAccessVerify } from "../auth/auth.prehandlers";
import { enrichScopedReportActor } from "../access/access-agent-scope";
import { createReportRouteGuards } from "./reports.route.shared";
import { getExpensesPivotFilterOptions } from "./expenses-pivot-report.filters";
import { getExpensesPivotDataset } from "./expenses-pivot-report.dataset";

export function registerExpensesPivotReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const expenseView = [jwtAccessVerify];
  const { reportViewPreHandler } = guards;
  void reportViewPreHandler;

  app.get(
    "/api/:slug/reports/expenses-pivot/filter-options",
    { preHandler: expenseView },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getExpensesPivotFilterOptions();
      return reply.send({ data });
    }
  );

  app.get("/api/:slug/reports/expenses-pivot/dataset", { preHandler: expenseView }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const statusRaw = q.statuses?.trim() || q.status?.trim() || "";
    const statuses = statusRaw
      ? [...new Set(statusRaw.split(/[,|]+/).map((s) => s.trim()).filter(Boolean))]
      : [];
    const jwtUser = getAccessUser(request);
    const actor = await enrichScopedReportActor(request.tenant!.id, {
      userId: actorUserIdOrNull(request),
      role: jwtUser.role ?? ""
    });
    const data = await getExpensesPivotDataset(
      request.tenant!.id,
      {
        page: 1,
        limit: 5000,
        status: statuses.length === 1 ? statuses[0] : undefined,
        statuses: statuses.length > 1 ? statuses : undefined,
        expense_type: q.expense_type?.trim() || undefined,
        agent_id: q.agent_id ? Number(q.agent_id) : undefined,
        warehouse_id: q.warehouse_id ? Number(q.warehouse_id) : undefined,
        from: q.from,
        to: q.to,
        archive: q.archive === "true"
      },
      actor
    );
    return reply.send({ data });
  });
}