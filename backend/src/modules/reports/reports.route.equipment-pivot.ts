import type { FastifyInstance } from "fastify";
import { ensureTenantContext } from "../../lib/tenant-context";
import { createReportRouteGuards } from "./reports.route.shared";
import {
  getEquipmentPivotDataset,
  getEquipmentPivotFilterOptions
} from "./equipment-pivot-report.dataset";

export function registerEquipmentPivotReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler } = guards;

  app.get("/api/:slug/reports/equipment-pivot/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const data = await getEquipmentPivotFilterOptions(request.tenant!.id);
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/equipment-pivot/dataset", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const statusRaw = q.status?.trim().toLowerCase();
    const status: "all" | "active" | "removed" =
      statusRaw === "all" || statusRaw === "removed" ? statusRaw : "active";
    const agent_id =
      q.agent_id && Number.isFinite(Number.parseInt(q.agent_id, 10))
        ? Number.parseInt(q.agent_id, 10)
        : undefined;
    const data = await getEquipmentPivotDataset(request.tenant!.id, {
      date_from: q.from?.trim() || q.date_from?.trim() || undefined,
      date_to: q.to?.trim() || q.date_to?.trim() || undefined,
      agent_id,
      inventory_type: q.inventory_type?.trim() || undefined,
      territory_1: q.territory_1?.trim() || undefined,
      territory_2: q.territory_2?.trim() || undefined,
      territory_3: q.territory_3?.trim() || undefined,
      status,
      search: q.search?.trim() || undefined
    });
    return reply.send({ data });
  });
}