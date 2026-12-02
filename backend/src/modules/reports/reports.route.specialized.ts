import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type {
  ExpeditorReturnsFilters,
  OrderQtyFilters,
  Visits2Filters,
  VisitTotalsFilters
} from "../../contracts/reports.schemas";
import {
  expeditorReturnsQuerySchema,
  orderQtyQuerySchema,
  visits2QuerySchema,
  visitTotalsQuerySchema
} from "../../contracts/reports.schemas";
import { sendApiError } from "../../lib/api-error";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { getAccessUser } from "../auth/auth.prehandlers";
import {
  exportExpeditorReturnsXlsx,
  getExpeditorReturnsByClients,
  getExpeditorReturnsByProducts,
  getExpeditorReturnsFilterOptions,
  getExpeditorReturnsOrders
} from "./expeditor-returns-report.service";
import {
  exportOrderQtyXlsx,
  getOrderQtyFilterOptions,
  getOrderQtyReport
} from "./order-qty-report.service";
import {
  exportVisitTotalsXlsx,
  getVisitTotalsFilterOptions,
  getVisitTotalsReport
} from "./visit-totals-report.service";
import {
  exportVisits2Xlsx,
  getVisits2FilterOptions,
  getVisits2Report
} from "./visits-2-report.service";
import { ensureTenantContext } from "../../lib/tenant-context";
import { registerClientSalesReportRoutes } from "./reports.route.client-sales";
import { registerGpsDeliveryRoutesReports } from "./reports.route.gps";
import { registerP1ReportRoutes } from "./reports.route.p1";
import { registerSku3ReportRoutes } from "./reports.route.sku-3";
import { registerExpeditorShipmentsReportRoutes } from "./reports.route.expeditor-shipments";
import { registerExcelExportReportRoutes } from "./reports.route.excel-export";
import { registerInventoryReportRoutes } from "./reports.route.inventory";
import { registerPhotoReportRoutes } from "./reports.route.photo";
import { registerTasksReportRoutes } from "./reports.route.tasks";
import { registerBonusesReportRoutes } from "./reports.route.bonuses";
import { registerCumulativeBonusReportRoutes } from "./reports.route.cumulative-bonus";
import { registerVisitsReportRoutes } from "./reports.route.visits";
import { registerDailyVisitsReportRoutes } from "./reports.route.daily-visits";
import { registerPricesReportRoutes } from "./reports.route.prices";
import { registerOutletClassReportRoutes } from "./reports.route.outlet-class";
import { registerExpeditorVisitsReportRoutes } from "./reports.route.expeditor-visits";
import { registerExpeditorShareReportRoutes } from "./reports.route.expeditor-share";
import { registerRfmReportRoutes } from "./reports.route.rfm";
import { registerBalanceControlReportRoutes } from "./reports.route.balance-control";
import { registerUniversalReturnsReportRoutes } from "./reports.route.universal-returns";
import { registerUniversalBonusesReportRoutes } from "./reports.route.universal-bonuses";
import { registerUniversalVisitsReportRoutes } from "./reports.route.universal-visits";
import { registerUniversalSalesReportRoutes } from "./reports.route.universal-sales";
import { registerDiscountDetailReportRoutes } from "./reports.route.discount-detail";
import { registerUniversalDiscountsReportRoutes } from "./reports.route.universal-discounts";
import { registerShelfReturnsReportRoutes } from "./reports.route.shelf-returns";
import { registerStockBalancesPivotReportRoutes } from "./reports.route.stock-balances";
import { registerStockReceiptsPivotReportRoutes } from "./reports.route.stock-receipts";
import { registerCashTransactionsPivotReportRoutes } from "./reports.route.cash-transactions";
import { registerExpensesPivotReportRoutes } from "./reports.route.expenses-pivot";
import { registerPlanAgentsPivotReportRoutes } from "./reports.route.plan-agents";
import { registerEquipmentPivotReportRoutes } from "./reports.route.equipment-pivot";
import { registerInventoryDashboardReportRoutes } from "./reports.route.inventory-dashboard";
import { registerLotBalancesPivotReportRoutes } from "./reports.route.lot-balances";
import { registerUserAccessPivotReportRoutes } from "./reports.route.user-access";
import { registerProductSalesReportRoutes } from "./reports.route.product-sales";
import { registerSalesCompareReportRoutes } from "./reports.route.sales-compare";
import { registerTareReportRoutes } from "./reports.route.tare";
import { registerFeedbackReportRoutes } from "./reports.route.feedback";
import { registerNrReportRoutes } from "./reports.route.nr";
import { createReportRouteGuards, parseReportQueryOr400, reportQueryRaw } from "./reports.route.shared";

export async function registerReportsSpecializedRoutes(app: FastifyInstance, guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()) {
  const { reportViewPreHandler, reportExportPreHandler, incomeViewPreHandler, incomeExportPreHandler } = guards;
  registerP1ReportRoutes(app, guards);
  registerClientSalesReportRoutes(app, guards);
  registerSku3ReportRoutes(app, guards);
  registerExpeditorShipmentsReportRoutes(app, guards);
  registerExcelExportReportRoutes(app, guards);
  registerInventoryReportRoutes(app, guards);
  registerPhotoReportRoutes(app, guards);
  registerTasksReportRoutes(app, guards);
  registerBonusesReportRoutes(app, guards);
  registerCumulativeBonusReportRoutes(app, guards);
  registerVisitsReportRoutes(app, guards);
  registerDailyVisitsReportRoutes(app, guards);
  registerPricesReportRoutes(app, guards);
  registerOutletClassReportRoutes(app, guards);
  registerExpeditorVisitsReportRoutes(app, guards);
  registerExpeditorShareReportRoutes(app, guards);
  registerRfmReportRoutes(app, guards);
  registerBalanceControlReportRoutes(app, guards);
  registerUniversalReturnsReportRoutes(app, guards);
  registerUniversalBonusesReportRoutes(app, guards);
  registerUniversalVisitsReportRoutes(app, guards);
  registerUniversalSalesReportRoutes(app, guards);
  registerDiscountDetailReportRoutes(app, guards);
  registerUniversalDiscountsReportRoutes(app, guards);
  registerShelfReturnsReportRoutes(app, guards);
  registerStockBalancesPivotReportRoutes(app, guards);
  registerStockReceiptsPivotReportRoutes(app, guards);
  registerCashTransactionsPivotReportRoutes(app, guards);
  registerExpensesPivotReportRoutes(app, guards);
  registerPlanAgentsPivotReportRoutes(app, guards);
  registerEquipmentPivotReportRoutes(app, guards);
  registerInventoryDashboardReportRoutes(app, guards);
  registerLotBalancesPivotReportRoutes(app, guards);
  registerUserAccessPivotReportRoutes(app);
  registerProductSalesReportRoutes(app, guards);
  registerSalesCompareReportRoutes(app, guards);
  registerTareReportRoutes(app, guards);
  registerFeedbackReportRoutes(app, guards);
  registerNrReportRoutes(app, guards);

  app.get("/api/:slug/reports/expeditor-returns/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const u = getAccessUser(request);
    const data = await getExpeditorReturnsFilterOptions(request.tenant!.id, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/expeditor-returns/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const u = getAccessUser(request);
    const { buffer, total, truncated } = await exportExpeditorReturnsXlsx(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", 'attachment; filename="vozvrat-ekspeditora.xlsx"')
      .header("X-Export-Truncated", truncated ? "1" : "0")
      .header("X-Export-Total", String(total))
      .send(buffer);
  });

  app.get("/api/:slug/reports/expeditor-returns/orders", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<ExpeditorReturnsFilters>(
      reply,
      request,
      expeditorReturnsQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const u = getAccessUser(request);
    const data = await getExpeditorReturnsOrders(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/expeditor-returns/by-products", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const u = getAccessUser(request);
    const q = parseReportQueryOr400<ExpeditorReturnsFilters>(
      reply,
      request,
      expeditorReturnsQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const data = await getExpeditorReturnsByProducts(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/expeditor-returns/by-clients", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const u = getAccessUser(request);
    const q = parseReportQueryOr400<ExpeditorReturnsFilters>(
      reply,
      request,
      expeditorReturnsQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const data = await getExpeditorReturnsByClients(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/order-qty/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const u = getAccessUser(request);
    const data = await getOrderQtyFilterOptions(request.tenant!.id, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/order-qty/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const u = getAccessUser(request);
    const { buffer, total, truncated } = await exportOrderQtyXlsx(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", 'attachment; filename="kolichestvo-zakazov.xlsx"')
      .header("X-Export-Truncated", truncated ? "1" : "0")
      .header("X-Export-Total", String(total))
      .send(buffer);
  });

  app.get("/api/:slug/reports/order-qty", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<OrderQtyFilters>(reply, request, orderQtyQuerySchema, reportQueryRaw(request));
    if (!q) return;
    const u = getAccessUser(request);
    const data = await getOrderQtyReport(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/visits-2/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const u = getAccessUser(request);
    const data = await getVisits2FilterOptions(request.tenant!.id, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/visits-2/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const u = getAccessUser(request);
    const { buffer, total, truncated } = await exportVisits2Xlsx(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", 'attachment; filename="po-vizitam-2.xlsx"')
      .header("X-Export-Truncated", truncated ? "1" : "0")
      .header("X-Export-Total", String(total))
      .send(buffer);
  });

  app.get("/api/:slug/reports/visits-2", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<Visits2Filters>(
      reply,
      request,
      visits2QuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const u = getAccessUser(request);
    const data = await getVisits2Report(request.tenant!.id, q, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/visit-totals/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const u = getAccessUser(request);
    const data = await getVisitTotalsFilterOptions(request.tenant!.id, {
      userId: actorUserIdOrNull(request),
      role: u.role
    });
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/visit-totals/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const u = getAccessUser(request);
    try {
      const { buffer, total, truncated } = await exportVisitTotalsXlsx(request.tenant!.id, q, {
        userId: actorUserIdOrNull(request),
        role: u.role
      });
      return reply
        .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        .header("Content-Disposition", 'attachment; filename="itogi-vizitov.xlsx"')
        .header("X-Export-Truncated", truncated ? "1" : "0")
        .header("X-Export-Total", String(total))
        .send(buffer);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg === "BAD_RANGE") {
        return sendApiError(reply, request, 400, "BAD_RANGE", "Период не более 93 дней");
      }
      throw e;
    }
  });

  app.get("/api/:slug/reports/visit-totals", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<VisitTotalsFilters>(
      reply,
      request,
      visitTotalsQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const u = getAccessUser(request);
    try {
      const data = await getVisitTotalsReport(request.tenant!.id, q, {
        userId: actorUserIdOrNull(request),
        role: u.role
      });
      return reply.send({ data });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg === "BAD_RANGE") {
        return sendApiError(reply, request, 400, "BAD_RANGE", "Период не более 93 дней");
      }
      throw e;
    }
  });

  registerGpsDeliveryRoutesReports(app, guards);
}
