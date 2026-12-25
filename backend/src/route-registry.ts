import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { registerAccessRoutes } from "./modules/access/access.route";
import { registerActivityRoutes } from "./modules/activity/activity.route";
import { registerErrorEventRoutes } from "./modules/error-events/error-events.route";
import { registerAuditEventRoutes } from "./modules/audit-events/audit-events.route";
import { registerAuthRoutes } from "./modules/auth/auth.route";
import { registerTelegramBotRoutes } from "./modules/telegram-bot/telegram-bot.route";
import { registerTgAppRoutes } from "./modules/tg-app/tg-app.route";
import { registerBonusRuleRoutes } from "./modules/bonus-rules/bonus-rules.route";
import { registerBonusStrategyRoutes } from "./modules/bonus-strategies/bonus-strategies.route";
import { registerCashDeskRoutes } from "./modules/cash-desks/cash-desks.route";
import { registerClientBalanceRoutes } from "./modules/client-balances/client-balances.route";
import { registerClientRoutes } from "./modules/clients/clients.route";
import { registerConsignmentRoutes } from "./modules/consignment/consignment.route";
import { registerCurrencyExchangeRateRoutes } from "./modules/currency-rates/currency-exchange-rates.route";
import { registerDashboardRoutes } from "./modules/dashboard/dashboard.route";
import { registerExpenseRoutes } from "./modules/expenses/expenses.route";
import { registerFieldRoutes } from "./modules/field/field.route";
import { registerGpsMonitoringRoutes } from "./modules/gps-monitoring/gps-monitoring.route";
import { registerGeoBoundaryRoutes } from "./modules/geo-boundaries/geo-boundaries.route";
import { registerJobRoutes } from "./modules/jobs/jobs.route";
import { registerLinkageRoutes } from "./modules/linkage/linkage.route";
import { registerMobileRoutes } from "./modules/mobile/mobile.route";
import { registerNotificationRoutes } from "./modules/notifications/notifications.route";
import { registerTaskRoutes } from "./modules/tasks/tasks.route";
import { registerLoginAlertRoutes } from "./modules/security/login-alerts.route";
import { registerAgentRoutePlanRoutes } from "./modules/field/agent-route-plan.route";
import { registerOpeningBalanceRoutes } from "./modules/opening-balances/opening-balances.route";
import { registerOrderAutomationRoutes } from "./modules/order-automation/order-automation.route";
import { registerOrderRoutes } from "./modules/orders/orders.route";
import { registerOrderStreamRoutes } from "./modules/orders/order-stream.route";
import { registerPaymentRoutes } from "./modules/payments/payments.route";
import { registerBankTransferInboxRoutes } from "./modules/bank-transfer-inbox/bank-transfer-inbox.route";
import { registerPlansRoutes } from "./modules/plans/plans.route";
import { registerProductCatalogRoutes } from "./modules/products/product-catalog.route";
import { registerProductPriceRoutes } from "./modules/products/product-prices.route";
import { registerProductRoutes } from "./modules/products/products.route";
import { registerPriceMatrixRoutes } from "./modules/products/price-matrix.route";
import { registerReferenceRoutes } from "./modules/reference/reference.route";
import { registerRefusalRoutes } from "./modules/refusals/refusals.route";
import { registerReportRoutes } from "./modules/reports/reports.route";
import { registerSalesDirectionRoutes } from "./modules/sales-directions/sales-directions.route";
import { registerSalesReturnRoutes } from "./modules/returns/sales-returns.route";
import { registerStaffRoutes } from "./modules/staff/staff.route";
import { registerStaffTransferRoutes } from "./modules/staff-transfer/staff-transfer.route";
import { registerStockRoutes } from "./modules/stock/stock.route";
import { registerRetailStockRoutes } from "./modules/stock/retail-stock.route";
import { registerWarehouseBlockRoutes } from "./modules/stock/warehouse-blocks.route";
import { registerSupplierRoutes } from "./modules/stock/suppliers.route";
import { registerGoodsReceiptRoutes } from "./modules/stock/goods-receipt.route";
import { registerStockTakeRoutes } from "./modules/stock/stock-takes.route";
import { registerWarehouseTransferRoutes } from "./modules/stock/warehouse-transfers.route";
import { registerSystemMigrationRoutes } from "./modules/system-migration/system-migration.route";
import { registerTenantSettingsRoutes } from "./modules/tenant-settings/tenant-settings.route";
import { registerDocumentEditLockRoutes } from "./modules/document-edit-lock/document-edit-lock.route";
import { registerTerritoryRoutes } from "./modules/territory/territory.route";
import { registerTimesheetRoutes } from "./modules/timesheet/timesheet.route";
import { registerTabelRoutes } from "./modules/tabel/tabel.route";
import { registerUserUiRoutes } from "./modules/users/user-ui.route";
import { registerWorkSlotRoutes } from "./modules/work-slots/work-slots.route";
import { registerPayrollRoutes } from "./modules/payroll/payroll.route";
import { registerLocalAssistantRoutes } from "./modules/assistant/local-assistant.route";
import { registerAiRoutes } from "./modules/ai/ai.route";
import { registerDailyReportRoutes } from "./modules/daily-reports/daily-report.route";

type RouteRegistrar = (app: FastifyInstance) => void | Promise<void>;

/** Barcha API route register funksiyalari — tartib `app.ts` dagi avvalgi tartib bilan mos. */
export const routeRegistrars: RouteRegistrar[] = [
  registerAuthRoutes,
  registerTelegramBotRoutes,
  registerTgAppRoutes,
  registerAccessRoutes,
  registerUserUiRoutes,
  registerClientRoutes,
  registerProductPriceRoutes,
  registerProductCatalogRoutes,
  registerProductRoutes,
  registerStaffRoutes,
  registerStaffTransferRoutes,
  registerConsignmentRoutes,
  registerSalesDirectionRoutes,
  registerBonusRuleRoutes,
  registerBonusStrategyRoutes,
  registerOrderAutomationRoutes,
  registerOrderRoutes,
  registerOrderStreamRoutes,
  registerDashboardRoutes,
  registerPaymentRoutes,
  registerBankTransferInboxRoutes,
  registerOpeningBalanceRoutes,
  registerClientBalanceRoutes,
  registerSalesReturnRoutes,
  registerReferenceRoutes,
  registerTenantSettingsRoutes,
  registerDailyReportRoutes,
  registerDocumentEditLockRoutes,
  registerAuditEventRoutes,
  registerActivityRoutes,
  registerErrorEventRoutes,
  registerStockRoutes,
  registerRetailStockRoutes,
  registerWarehouseBlockRoutes,
  registerSupplierRoutes,
  registerGoodsReceiptRoutes,
  registerCashDeskRoutes,
  registerCurrencyExchangeRateRoutes,
  fp(
    async (app) => {
      await registerReportRoutes(app);
    },
    { name: "register-report-routes", fastify: "4.x" }
  ),
  registerStockTakeRoutes,
  registerWarehouseTransferRoutes,
  registerExpenseRoutes,
  registerTerritoryRoutes,
  registerGeoBoundaryRoutes,
  registerPriceMatrixRoutes,
  registerFieldRoutes,
  registerAgentRoutePlanRoutes,
  registerGpsMonitoringRoutes,
  registerRefusalRoutes,
  registerNotificationRoutes,
  registerTaskRoutes,
  registerLoginAlertRoutes,
  registerMobileRoutes,
  registerLinkageRoutes,
  registerJobRoutes,
  registerTimesheetRoutes,
  registerTabelRoutes,
  registerWorkSlotRoutes,
  registerPlansRoutes,
  registerPayrollRoutes,
  fp(
    async (app) => {
      registerLocalAssistantRoutes(app);
    },
    { name: "register-local-assistant-routes", fastify: "4.x" }
  ),
  fp(
    async (app) => {
      await registerAiRoutes(app);
    },
    { name: "register-ai-routes", fastify: "4.x" }
  ),
  registerSystemMigrationRoutes
];

/** Plugin + route registry orqali barcha marshrutlarni ro'yxatdan o'tkazadi. */
export function registerAllRoutes(app: FastifyInstance): void {
  for (const register of routeRegistrars) {
    app.register(register);
  }
}
