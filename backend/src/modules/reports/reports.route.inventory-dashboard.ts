import type { FastifyInstance } from "fastify";
import { ensureTenantContext } from "../../lib/tenant-context";
import { createReportRouteGuards } from "./reports.route.shared";
import {
  getInventoryDashboardDataset,
  getInventoryDashboardFilterOptions
} from "./inventory-dashboard-report.dataset";

export function registerInventoryDashboardReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler } = guards;

  app.get(
    "/api/:slug/reports/inventory-dashboard/filter-options",
    { preHandler: reportViewPreHandler },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getInventoryDashboardFilterOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.get(
    "/api/:slug/reports/inventory-dashboard/dataset",
    { preHandler: reportViewPreHandler },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = request.query as Record<string, string | undefined>;
      const statusRaw = q.status?.trim().toLowerCase();
      const status: "all" | "active" | "removed" =
        statusRaw === "all" || statusRaw === "removed" ? statusRaw : "active";
      const agent_id =
        q.agent_id && Number.isFinite(Number.parseInt(q.agent_id, 10))
          ? Number.parseInt(q.agent_id, 10)
          : undefined;
      const data = await getInventoryDashboardDataset(request.tenant!.id, {
        agent_id,
        inventory_type: q.inventory_type?.trim() || undefined,
        status,
        search: q.search?.trim() || undefined
      });
      return reply.send({ data });
    }
  );
}
