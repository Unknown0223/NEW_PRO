import type { FastifyInstance } from "fastify";
import type { FeedbackReportFilters } from "./feedback-report.service";
import { feedbackReportQuerySchema } from "../../contracts/reports.schemas.ports";
import { ensureTenantContext } from "../../lib/tenant-context";
import {
  exportFeedbackReportXlsx,
  getFeedbackReport,
  getFeedbackReportFilterOptions
} from "./feedback-report.service";
import { createReportRouteGuards, parseReportQueryOr400, reportQueryRaw } from "./reports.route.shared";

export function registerFeedbackReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler, reportExportPreHandler } = guards;

  app.get(
    "/api/:slug/reports/feedback/filter-options",
    { preHandler: reportViewPreHandler },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await getFeedbackReportFilterOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.get("/api/:slug/reports/feedback/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const { buffer, total, truncated } = await exportFeedbackReportXlsx(request.tenant!.id, q);
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", 'attachment; filename="obratnaya-svyaz.xlsx"')
      .header("X-Export-Truncated", truncated ? "1" : "0")
      .header("X-Export-Total", String(total))
      .send(buffer);
  });

  app.get("/api/:slug/reports/feedback", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<FeedbackReportFilters>(
      reply,
      request,
      feedbackReportQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const data = await getFeedbackReport(request.tenant!.id, q);
    return reply.send({ data });
  });
}
