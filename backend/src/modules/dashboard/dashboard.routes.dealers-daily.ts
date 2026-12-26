import type { FastifyInstance } from "fastify";
import { recordDashboardPerf } from "../../lib/dashboard-perf-log";
import { ensureTenantContext } from "../../lib/tenant-context";
import { getAccessUser } from "../auth/auth.prehandlers";
import {
  allowedDiaryBranchKeys,
  filterDealersDailySnapshot
} from "./dashboard.dealers-daily.scope";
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
      const snapshot = await getDealersDailySnapshot(request.tenant!.id, date);
      const userId = Number(accessUser.sub);
      const allowed = await allowedDiaryBranchKeys(request.tenant!.id, {
        userId: Number.isFinite(userId) && userId > 0 ? userId : null,
        role: accessUser.role
      });
      const data = filterDealersDailySnapshot(snapshot, allowed);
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
