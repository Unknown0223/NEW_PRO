import type { FastifyInstance } from "fastify";
import { sendApiError } from "../../lib/api-error";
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
import { getLotBalancesReportDataset } from "./lot-balances-report.dataset";

export function registerLotBalancesPivotReportRoutes(
  app: FastifyInstance,
  _guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  void _guards;
  const stockView = [
    jwtAccessVerify,
    requireRolesOrSkladchikEntitlement(catalogRoles, "stock_balance_list", STOCK_BALANCES_VIEW_PERMISSIONS)
  ];

  app.get(
    "/api/:slug/reports/lot-balances/filter-options",
    { preHandler: stockView },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getStockBalancesPivotFilterOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.get("/api/:slug/reports/lot-balances/dataset", { preHandler: stockView }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const raw = request.query as Record<string, string | undefined>;
    const warehouse_id =
      raw.warehouse_id && Number.isFinite(Number.parseInt(raw.warehouse_id, 10))
        ? Number.parseInt(raw.warehouse_id, 10)
        : undefined;
    const category_id =
      raw.category_id && Number.isFinite(Number.parseInt(raw.category_id, 10))
        ? Number.parseInt(raw.category_id, 10)
        : undefined;
    const qtyRaw = (raw.qty_mode ?? "all").trim().toLowerCase();
    const qty_mode: "all" | "positive" | "zero" =
      qtyRaw === "positive" || qtyRaw === "zero" ? qtyRaw : "all";
    const allowedWarehouseIds = await resolveStockActorWarehouseIds(request, request.tenant!.id);
    if (!isStockWarehouseAllowed(allowedWarehouseIds, warehouse_id)) {
      return sendApiError(reply, request, 403, "ForbiddenWarehouse");
    }
    const data = await getLotBalancesReportDataset(
      request.tenant!.id,
      {
        warehouse_id,
        category_id,
        q: raw.q?.trim() ?? "",
        qty_mode
      },
      allowedWarehouseIds
    );
    return reply.send({ data });
  });
}
