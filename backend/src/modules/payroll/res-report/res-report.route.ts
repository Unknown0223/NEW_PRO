import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sendApiError } from "../../../lib/api-error";
import { attachmentContentDisposition } from "../../../lib/content-disposition";
import { TgApiError } from "../../tg-app/tg-api";
import { payrollCtx, perm, sendZod } from "../payroll.route-helpers";
import { isValidYmd } from "./res-report.settings.pure";
import { getResTelegramSettings, getResTelegramSettingsRaw, updateResTelegramSettings } from "./res-report.settings";
import { sendResReportToTelegram, sendResTestMessage } from "./res-report.telegram";
import { generateResReportForTenant } from "./res-report.xlsx";
import { registerPayrollResReportPublicRoutes } from "./res-report.public.route";
import { registerPayrollResReportViewRoutes } from "./res-report.route.view";

const VIEW = ["staff.zarplaty.view"];
const UPDATE = ["staff.zarplaty.update"];

const patchSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  botToken: z.string().max(200).optional(),
  clearBotToken: z.boolean().optional(),
  chatId: z.string().max(128).optional(),
  messageThreadId: z.number().int().positive().nullable().optional(),
  sendHour: z.number().int().min(0).max(23).optional(),
  sendMinute: z.number().int().min(0).max(59).optional(),
  skipSunday: z.boolean().optional(),
  sheetNameMode: z.enum(["month", "fixed_noyabr"]).optional(),
  dateMode: z.enum(["prev_workday", "today"]).optional(),
  includeVacantSlots: z.boolean().optional(),
  includeHelperSheets: z.boolean().optional(),
  includeWebLink: z.boolean().optional(),
  shareTtlHours: z.number().int().min(1).max(720).optional(),
  publicWebUrl: z.string().max(300).optional(),
  captionTemplate: z.string().max(600).optional()
});

const sendBodySchema = z.object({
  year: z.number().int().min(2020).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  date: z.string().max(16).optional(),
  chat_id: z.string().max(128).optional(),
  force: z.boolean().optional()
});

const testBodySchema = z.object({
  chat_id: z.string().max(128).optional()
});

function parseOptInt(raw: unknown, min: number, max: number): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

export async function registerPayrollResReportRoutes(app: FastifyInstance): Promise<void> {
  await registerPayrollResReportPublicRoutes(app);
  await registerPayrollResReportViewRoutes(app);
  app.get("/api/:slug/payroll/res-report/settings", perm(...VIEW), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    return reply.send({ data: await getResTelegramSettings(c.tenantId) });
  });

  app.patch("/api/:slug/payroll/res-report/settings", perm(...UPDATE), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    const parsed = patchSettingsSchema.safeParse(req.body ?? {});
    if (!parsed.success) return sendZod(reply, req, parsed.error);
    return reply.send({ data: await updateResTelegramSettings(c.tenantId, parsed.data, c.actorId) });
  });

  app.get("/api/:slug/payroll/res-report/download", perm(...VIEW, "staff.zarplaty.copy"), async (req, reply) => {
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
    const includeHelperSheets =
      q.include_helpers === "true" || q.include_helpers === "1"
        ? true
        : q.include_helpers === "false" || q.include_helpers === "0"
          ? false
          : stored.includeHelperSheets;
    const { buffer, filename } = await generateResReportForTenant(c.tenantId, {
      year,
      month,
      reportDateYmd: dateRaw,
      sheetNameMode: stored.sheetNameMode,
      includeVacantSlots: stored.includeVacantSlots,
      includeHelperSheets
    });
    return reply
      .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .header("Content-Disposition", attachmentContentDisposition(filename))
      .header("Cache-Control", "no-store")
      .send(buffer);
  });

  app.post("/api/:slug/payroll/res-report/send", perm(...UPDATE), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    const parsed = sendBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) return sendZod(reply, req, parsed.error);
    if (parsed.data.date && !isValidYmd(parsed.data.date)) {
      return sendApiError(reply, req, 400, "BadDate", "date must be YYYY-MM-DD");
    }
    try {
      const result = await sendResReportToTelegram(c.tenantId, {
        year: parsed.data.year,
        month: parsed.data.month,
        dateYmd: parsed.data.date,
        chatIdOverride: parsed.data.chat_id,
        force: parsed.data.force,
        trigger: "manual",
        actorUserId: c.actorId
      });
      return reply.send({ data: result });
    } catch (e) {
      if (e instanceof Error && e.message === "BOT_TOKEN_MISSING") {
        return sendApiError(reply, req, 400, "TelegramBotTokenMissing", "Bot token sozlanmagan");
      }
      if (e instanceof Error && e.message === "CHAT_ID_MISSING") {
        return sendApiError(reply, req, 400, "TelegramChatIdMissing", "Guruh chat_id ko'rsatilmagan");
      }
      if (e instanceof TgApiError) {
        return sendApiError(reply, req, 502, "TelegramApiError", e.description);
      }
      throw e;
    }
  });

  app.post("/api/:slug/payroll/res-report/test", perm(...UPDATE), async (req, reply) => {
    const c = payrollCtx(req, reply);
    if (!c) return;
    const parsed = testBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) return sendZod(reply, req, parsed.error);
    try {
      const result = await sendResTestMessage(c.tenantId, parsed.data.chat_id);
      return reply.send({ data: result });
    } catch (e) {
      if (e instanceof Error && e.message === "BOT_TOKEN_MISSING") {
        return sendApiError(reply, req, 400, "TelegramBotTokenMissing", "Bot token sozlanmagan");
      }
      if (e instanceof Error && e.message === "CHAT_ID_MISSING") {
        return sendApiError(reply, req, 400, "TelegramChatIdMissing", "Guruh chat_id ko'rsatilmagan");
      }
      if (e instanceof TgApiError) {
        return sendApiError(reply, req, 502, "TelegramApiError", e.description);
      }
      throw e;
    }
  });
}
