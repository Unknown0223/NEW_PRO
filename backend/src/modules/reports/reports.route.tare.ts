import type { FastifyInstance } from "fastify";
import type { TareReportFilters } from "./tare-report.service";
import { tareReportQuerySchema } from "../../contracts/reports.schemas.ports";
import { ensureTenantContext } from "../../lib/tenant-context";
import {
  exportTareReportXlsx,
  getTareReport,
  getTareReportFilterOptions
} from "./tare-report.service";
import { createReportRouteGuards, parseReportQueryOr400, reportQueryRaw } from "./reports.route.shared";

export function registerTareReportRoutes(
  app: FastifyInstance,
  guards: ReturnType<typeof createReportRouteGuards> = createReportRouteGuards()
) {
  const { reportViewPreHandler, reportExportPreHandler } = guards;

  app.get("/api/:slug/reports/tare/filter-options", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const data = await getTareReportFilterOptions(request.tenant!.id);
    return reply.send({ data });
  });

  app.get("/api/:slug/reports/tare/export", { preHandler: reportExportPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = request.query as Record<string, string | undefined>;
    const { buffer, total, truncated } = await exportTareReportXlsx(request.tenant!.id, q);
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", 'attachment; filename="po-taram.xlsx"')
      .header("X-Export-Truncated", truncated ? "1" : "0")
      .header("X-Export-Total", String(total))
      .send(buffer);
  });

  app.get("/api/:slug/reports/tare", { preHandler: reportViewPreHandler }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = parseReportQueryOr400<TareReportFilters>(
      reply,
      request,
      tareReportQuerySchema,
      reportQueryRaw(request)
    );
    if (!q) return;
    const data = await getTareReport(request.tenant!.id, q);
    return reply.send({ data });
  });
}
