import type { FastifyInstance } from "fastify";
import { recordDashboardPerf } from "../../lib/dashboard-perf-log";
import { ensureTenantContext } from "../../lib/tenant-context";
import { getAccessUser } from "../auth/auth.prehandlers";
import { getDealersDailySnapshot } from "./dashboard.dealers-daily.snapshot";
import { normalizeYmd } from "./dashboard.helpers";
import { dashboardStatsPreHandler } from "./dashboard.routes.shared";

export function registerDashboardDealersDailyRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/dashboard/dealers-daily",
    { preHandler: dashboardStatsPreHandler },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = request.query as { date?: string };
      const date = normalizeYmd(q.date);
      const accessUser = getAccessUser(request);
      const t0 = Date.now();
      const data = await getDealersDailySnapshot(request.tenant!.id, date);
      recordDashboardPerf(request.log, reply, {
        route: "dealers-daily",
        tenantId: request.tenant!.id,
        durationMs: Date.now() - t0,
        supervisorRole: accessUser.role === "supervisor"
      });
      return reply.send(data);
    }
  );
}
