import type { FastifyInstance } from "fastify";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { ensureTenantContext } from "../../lib/tenant-context";
import { jwtAccessVerify } from "../auth/auth.prehandlers";
import { requireRolesOrSkladchikEntitlement } from "../staff/skladchik-access.prehandler";
import { catalogRoles } from "../stock/stock.route.shared";
import { z } from "zod";
import { stockReceiptsReportQuerySchema } from "../stock/stock.route.schemas";

const stockReceiptsPivotQuerySchema = stockReceiptsReportQuerySchema
  .omit({ page: true, limit: true })
  .extend({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(5000).optional().default(5000)
  });
import { createReportRouteGuards } from "./reports.route.shared";
import { getStockReceiptsPivotFilterOptions } from "./stock-receipts-report.filters";
import { getStockReceiptsReportDataset } from "./stock-receipts-report.dataset";

export function registerStockReceiptsPivotReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const stockView = [jwtAccessVerify, requireRolesOrSkladchikEntitlement(catalogRoles, "receipt_list")];
  void guards;

  app.get(
    "/api/:slug/reports/stock-receipts/filter-options",
    { preHandler: stockView },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getStockReceiptsPivotFilterOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.get("/api/:slug/reports/stock-receipts/dataset", { preHandler: stockView }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const parsed = stockReceiptsPivotQuerySchema.safeParse({
      ...(request.query as Record<string, unknown>),
      page: 1,
      limit: 5000
    });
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
    const q = parsed.data;
    const data = await getStockReceiptsReportDataset(request.tenant!.id, {
      date_from: q.date_from,
      date_to: q.date_to,
      warehouse_id: q.warehouse_id,
      category_id: q.category_id,
      supplier_id: q.supplier_id,
      q: q.q ?? "",
      page: 1,
      limit: 5000
    });
    return reply.send({ data });
  });
}