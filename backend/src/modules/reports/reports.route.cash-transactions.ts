import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { ensureTenantContext } from "../../lib/tenant-context";
import { createReportRouteGuards } from "./reports.route.shared";
import { getCashTransactionsPivotFilterOptions } from "./cash-transactions-report.filters";
import { getCashTransactionsReportDataset } from "./cash-transactions-report.dataset";

const cashTransactionsQuerySchema = z.object({
  date_from: z.string().min(1),
  date_to: z.string().min(1),
  cash_desk_id: z.coerce.number().int().positive().optional()
});

export function registerCashTransactionsPivotReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler } = guards;

  app.get(
    "/api/:slug/reports/cash-transactions/filter-options",
    { preHandler: reportViewPreHandler },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getCashTransactionsPivotFilterOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.get(
    "/api/:slug/reports/cash-transactions/dataset",
    { preHandler: reportViewPreHandler },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = cashTransactionsQuerySchema.safeParse(request.query);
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
      const data = await getCashTransactionsReportDataset(request.tenant!.id, parsed.data);
      return reply.send({ data });
    }
  );
}