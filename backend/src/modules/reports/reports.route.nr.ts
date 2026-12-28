import type { FastifyInstance } from "fastify";
import type { NrReportFilters } from "./nr-report.service";
import { nrReportQuerySchema } from "../../contracts/reports.schemas.ports";
import { ensureTenantContext } from "../../lib/tenant-context";
import { exportNrReportXlsx, getNrReport, getNrReportFilterOptions } from "./nr-report.service";
import { createReportRouteGuards, parseReportQueryOr400, reportQueryRaw } from "./reports.route.shared";

export function registerNrReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler, reportExportPreHandler } = guards;

  app.get("/api/:slug/reports/nr/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const data = await getNrReportFilterOptions(request.tenant!.id);
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/nr/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const { buffer, total, truncated } = await exportNrReportXlsx(request.tenant!.id, q);
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", 'attachment; filename="nr-otchyot.xlsx"')
      .header("X-Export-Truncated", truncated ? "1" : "0")
      .header("X-Export-Total", String(total))
      .send(buffer);
  });

  app.get("/api/:slug/reports/nr", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<NrReportFilters>(
      reply,
      request,
      nrReportQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const data = await getNrReport(request.tenant!.id, q);
    return reply.send({ data });
  });
}
