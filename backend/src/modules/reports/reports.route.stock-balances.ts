import type { FastifyInstance } from "fastify";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { ensureTenantContext } from "../../lib/tenant-context";
import { jwtAccessVerify } from "../auth/auth.prehandlers";
import {
  requireRolesOrSkladchikEntitlement,
  STOCK_BALANCES_VIEW_PERMISSIONS
} from "../staff/skladchik-access.prehandler";
import { catalogRoles } from "../stock/stock.route.shared";
import { isStockWarehouseAllowed, resolveStockActorWarehouseIds } from "../stock/stock.actor-scope";
import { createReportRouteGuards } from "./reports.route.shared";
import { getStockBalancesPivotFilterOptions } from "./stock-balances-report.filters";
import { getStockBalancesReportDataset } from "./stock-balances-report.dataset";
import { parseStockBalancesPivotQuery } from "./stock-balances-report.parse";

export function registerStockBalancesPivotReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const stockView = [
    jwtAccessVerify,
    requireRolesOrSkladchikEntitlement(catalogRoles, "stock_balance_list", STOCK_BALANCES_VIEW_PERMISSIONS)
  ];

  app.get(
    "/api/:slug/reports/stock-balances/filter-options",
    { preHandler: stockView },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getStockBalancesPivotFilterOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.get("/api/:slug/reports/stock-balances/dataset", { preHandler: stockView }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const raw = request.query as Record<string, string | undefined>;
    const q = parseStockBalancesPivotQuery(raw);
    if (!q) {
      return sendApiError(reply, request, 400, "ValidationError", "Request validation failed");
    }
    const allowedWarehouseIds = await resolveStockActorWarehouseIds(request, request.tenant!.id);
    if (!isStockWarehouseAllowed(allowedWarehouseIds, q.warehouse_id)) {
      return sendApiError(reply, request, 403, "ForbiddenWarehouse");
    }
    const data = await getStockBalancesReportDataset(request.tenant!.id, q, allowedWarehouseIds);
    return reply.send({ data });
  });

}