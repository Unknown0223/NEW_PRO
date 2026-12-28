import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sendApiError } from "../../../lib/api-error";
import { payrollCtx, perm, sendZod } from "../payroll.route-helpers";
import { isValidYmd, resolveDefaultReportDate } from "./res-report.settings.pure";
import {
  getResTelegramSettingsRaw,
  resShareSigningSecret,
  resolveResPublicOrigins,
  revokeResShareLinks
} from "./res-report.settings";
import { createResShareLink, normalizeHttpOrigin } from "./res-report.share.pure";
import { buildResReportView } from "./res-report.view";

const VIEW = ["staff.zarplaty.view"];
const UPDATE = ["staff.zarplaty.update"];

const shareLinkBodySchema = z.object({
  year: z.number().int().min(2020).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  date: z.string().max(16).optional(),
  include_vacant: z.boolean().optional(),
  include_helpers: z.boolean().optional()
});

function parseOptInt(raw: unknown, min: number, max: number): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

function firstHeader(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function originHintFromRequest(headers: Record<string, string | string[] | undefined>): string {
  const direct = normalizeHttpOrigin(firstHeader(headers.origin));
  if (direct) return direct;
  const host = firstHeader(headers["x-forwarded-host"]).split(",")[0]?.trim() || firstHeader(headers.host).trim();
  const proto = firstHeader(headers["x-forwarded-proto"]).split(",")[0]?.trim() || "https";
  return host ? normalizeHttpOrigin(`${proto}://${host}`) : "";
}

export async function registerPayrollResReportViewRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/:slug/payroll/res-report/view", perm(...VIEW), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    const q = (req.query ?? {}) as Record<string, unknown>;
    const year = parseOptInt(q.year, 2020, 2100);
    const month = parseOptInt(q.month, 1, 12);
    const dateRaw = typeof q.date === "string" ? q.date.trim() : undefined;
    if (dateRaw && !isValidYmd(dateRaw)) {
      return sendApiError(reply, req, 400, "BadDate", "date must be YYYY-MM-DD");
    }
    const { stored } = await getResTelegramSettingsRaw(c.tenantId);
    const includeVacantSlots =
      q.include_vacant === "true" || q.include_vacant === "1"
        ? true
        : q.include_vacant === "false" || q.include_vacant === "0"
          ? false
          : stored.includeVacantSlots;
    const { loadResReportData } = await import("./res-report.loader");
    const data = await loadResReportData(c.tenantId, {
      year,
      month,
      reportDateYmd: dateRaw,
      sheetNameMode: stored.sheetNameMode,
      includeVacantSlots,
      includeHelperSheets: false
    });
    return reply.header("Cache-Control", "no-store").send({ data: { ...buildResReportView(data), includeVacantSlots } });
  });

  app.post("/api/:slug/payroll/res-report/share-link", perm(...VIEW), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    const parsed = shareLinkBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) return sendZod(reply, req, parsed.error);
    if (parsed.data.date && !isValidYmd(parsed.data.date)) {
      return sendApiError(reply, req, 400, "BadDate", "date must be YYYY-MM-DD");
    }
    const { stored, timezone } = await getResTelegramSettingsRaw(c.tenantId);
    if (!stored.includeWebLink) {
      return sendApiError(reply, req, 400, "ShareDisabled", "Веб-доступ по ссылкам отключён в настройках отчёта РЕС.");
    }
    const rawDate = parsed.data.date || resolveDefaultReportDate(new Date(), timezone, stored.dateMode);
    const [ry, rm] = rawDate.split("-").map(Number);
    const year = parsed.data.year ?? ry!;
    const month = parsed.data.month ?? rm!;
    const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const reportDateYmd = rawDate.startsWith(monthPrefix) ? rawDate : `${monthPrefix}-${String(lastDay).padStart(2, "0")}`;
    const origins = resolveResPublicOrigins(stored, originHintFromRequest(req.headers));
    const link = createResShareLink({
      tenantId: c.tenantId,
      year,
      month,
      reportDateYmd,
      tokenVersion: stored.shareTokenVersion,
      includeVacantSlots: parsed.data.include_vacant ?? stored.includeVacantSlots,
      includeHelperSheets: parsed.data.include_helpers ?? stored.includeHelperSheets,
      ttlHours: stored.shareTtlHours,
      secret: resShareSigningSecret(),
      appOrigin: origins.appOrigin,
      apiOrigin: origins.apiOrigin,
      allowLocal: true
    });
    if (!link.webUrl) {
      return sendApiError(reply, req, 400, "PublicUrlMissing", "Укажите публичный URL панели (PUBLIC_APP_URL или в настройках РЕС).");
    }
    return reply.header("Cache-Control", "no-store").send({
      data: {
        url: link.webUrl,
        downloadUrl: link.downloadUrl,
        expiresAt: link.expiresAt,
        tokenVersion: link.tokenVersion
      }
    });
  });

  app.post("/api/:slug/payroll/res-report/revoke-links", perm(...UPDATE), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    return reply.send({ data: await revokeResShareLinks(c.tenantId, c.actorId) });
  });
}
