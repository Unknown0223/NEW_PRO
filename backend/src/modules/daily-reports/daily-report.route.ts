import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sendApiError, zodValidationSummary } from "../../lib/api-error";
import { ensureTenantContext } from "../../lib/tenant-context";
import { jwtAccessVerify, requireAnyPermission } from "../auth/auth.prehandlers";
import {
  deliverDailyReport,
  getDailyReportSettings,
  saveDailyReportSettings
} from "./daily-report.send";
import { maskDailyReportSettings, reportBusinessDate } from "./daily-report.pure";

const READ_KEYS = ["settings.kunlik_hisobot.view", "settings.profil_kompanii.view", "settings.kunlik_hisobot.update", "settings.profil_kompanii.update"];
const WRITE_KEYS = ["settings.kunlik_hisobot.update", "settings.profil_kompanii.update"];

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  botToken: z.string().max(256).optional(),
  clearBotToken: z.boolean().optional(),
  chatIds: z.array(z.string().max(32)).max(20).optional(),
  kassaTime: z.string().max(5).optional(),
  salesTime: z.string().max(5).optional()
});

const sendSchema = z.object({
  report: z.enum(["kassa", "sales", "both"])
});

function sendError(err: unknown, reply: Parameters<typeof sendApiError>[0], request: Parameters<typeof sendApiError>[1]) {
  const code = err instanceof Error ? err.message : "";
  if (code === "NO_TOKEN") return sendApiError(reply, request, 400, "DailyReportNoToken", "Bot tokenini kiriting");
  if (code === "NO_CHAT") return sendApiError(reply, request, 400, "DailyReportNoChat", "Guruh ID sini kiriting");
  if (code === "TELEGRAM_FAILED") {
    return sendApiError(reply, request, 502, "DailyReportTelegram", "Telegram guruhga yubormadi. Bot guruhda ekanini tekshiring");
  }
  throw err;
}

export async function registerDailyReportRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/settings/daily-reports",
    { preHandler: [jwtAccessVerify, requireAnyPermission(READ_KEYS)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const settings = await getDailyReportSettings(request.tenant!.id);
      return reply.send({ settings: maskDailyReportSettings(settings) });
    }
  );

  app.put(
    "/api/:slug/settings/daily-reports",
    { preHandler: [jwtAccessVerify, requireAnyPermission(WRITE_KEYS)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = patchSchema.safeParse(request.body);
      if (!parsed.success) return sendApiError(reply, request, 400, "Validation", zodValidationSummary(parsed.error));
      const settings = await saveDailyReportSettings(request.tenant!.id, parsed.data);
      return reply.send({ settings });
    }
  );

  app.post(
    "/api/:slug/settings/daily-reports/send",
    { preHandler: [jwtAccessVerify, requireAnyPermission(WRITE_KEYS)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = sendSchema.safeParse(request.body);
      if (!parsed.success) return sendApiError(reply, request, 400, "Validation", zodValidationSummary(parsed.error));
      const iso = reportBusinessDate(new Date()) ?? reportBusinessDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
      if (!iso) return sendApiError(reply, request, 400, "DailyReportNoDay", "Bu kunga hisobot yo'q");
      const kinds = parsed.data.report === "both" ? (["kassa", "sales"] as const) : ([parsed.data.report] as const);
      try {
        const results = [];
        for (const kind of kinds) results.push(await deliverDailyReport(request.tenant!.id, kind, iso));
        return reply.send({ ok: true, results });
      } catch (err) {
        return sendError(err, reply, request);
      }
    }
  );
}
