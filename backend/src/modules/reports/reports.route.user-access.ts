import type { FastifyInstance } from "fastify";
import { prisma } from "../../config/database";
import { ensureTenantContext } from "../../lib/tenant-context";
import { adminOrAccessManager, accessUsersScopeWhere } from "../access/access.route.shared";
import {
  getUserAccessPivotDataset,
  getUserAccessPivotFilterOptions
} from "./user-access-pivot-report.dataset";

export function registerUserAccessPivotReportRoutes(app: FastifyInstance) {
  app.get("/api/:slug/reports/user-access/filter-options", { preHandler: [...adminOrAccessManager] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const data = await getUserAccessPivotFilterOptions(request.tenant!.id);
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/user-access/dataset", { preHandler: [...adminOrAccessManager] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const tenantId = request.tenant!.id;
    const q = request.query as Record<string, string | undefined>;
    const staffScope = await accessUsersScopeWhere(request, tenantId);
    const visible_user_ids = staffScope
      ? (
          await prisma.user.findMany({
            where: { tenant_id: tenantId, AND: [staffScope] },
            select: { id: true }
          })
        ).map((u) => u.id)
      : undefined;
    const actionTypes = q.action_types?.trim() || q.action_type?.trim() || "";
    const firstType = actionTypes.split(/[,|]+/).map((s) => s.trim()).filter(Boolean)[0];
    const data = await getUserAccessPivotDataset(
      tenantId,
      {
        from: q.from?.trim() || undefined,
        to: q.to?.trim() || undefined,
        action_type: firstType,
        search: q.search?.trim() || undefined
      },
      visible_user_ids
    );
    return reply.send({ data });
  });
}