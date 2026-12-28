import { logger } from "../../../config/logger";
import { appendTenantAuditEvent, AuditEntityType } from "../../../lib/tenant-audit";
import { ymdInTimeZone } from "../../../lib/workday-calendar";
import { TgApiError, type TgInlineKeyboard } from "../../tg-app/tg-api";
import { esc, money } from "../../tg-app/tg-ui.pure";
import {
  RES_SETTINGS_KEY,
  UZ_MONTH_SHEETS,
  resolveDefaultReportDate
} from "./res-report.settings.pure";
import {
  effectiveBotToken,
  effectiveChatId,
  getResTelegramSettingsRaw,
  recordResSendOutcome,
  resShareSigningSecret,
  resolveResPublicOrigins
} from "./res-report.settings";
import { createResShareLink } from "./res-report.share.pure";
import type { ResSendResult, ResSummaryMetrics, ResTelegramSettingsStored } from "./res-report.types";
import { generateResReportForTenant } from "./res-report.xlsx";

function fmtYmdRu(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${d}.${m}.${y}` : ymd;
}

/** Telegram guruhi uchun qisqa va aniq HTML sarlavha (max 1024 belgi). */
export function formatResTelegramCaption(
  summary: ResSummaryMetrics,
  tenantName: string,
  customHeader = "",
  webUrl = ""
): string {
  const monthLabel = UZ_MONTH_SHEETS[summary.month - 1] ?? String(summary.month);
  const pct = `${(summary.factPct * 100).toFixed(1)}%`;
  const lines = [
    customHeader.trim() ? `<b>${esc(customHeader.trim())}</b>` : `📊 <b>РЕС Hisobot — ${esc(monthLabel)} ${summary.year}</b>`,
    `🏢 ${esc(tenantName)} · 📅 ${esc(fmtYmdRu(summary.reportDateYmd))}`,
    `🗓 Ish kuni: <b>${summary.elapsedWorkDays} / ${summary.planWorkDays}</b>`,
    ``,
    `📈 <b>Oylik KPI:</b>`,
    `• Plan: ${money(summary.totalPlan)}`,
    `• Fakt (net): ${money(summary.totalFact)} (<b>${pct}</b>)`,
    `• Vazvrat: ${money(summary.totalReturns)}`,
    `• Kirim: ${money(summary.totalKirim)}`,
    ``,
    `💵 <b>Kunlik (${esc(fmtYmdRu(summary.reportDateYmd))}):</b>`,
    `• Sotuv: ${money(summary.dailySales)}`,
    `• Kirim (programma): ${money(summary.dailyProgramCash)}`,
    `• Kirim (kassa): ${money(summary.dailyCashDesk)}`,
    `• Debitorlik: ${money(summary.totalDebt)}`,
    ``,
    `👥 Jamoa: ${summary.teamCount} | ТП: ${summary.agentCount} (vakant: ${summary.vacantCount})`,
    `💼 Oylik fondi: ${money(summary.totalPayroll)} + dostavka ${money(summary.totalDeliveryPayroll)}`,
    ...(webUrl ? [``, `🔗 <a href="${esc(webUrl)}">Webda ochish</a>`] : [])
  ];
  const joined = lines.join("\n");
  return joined.length <= 1000 ? joined : `${joined.slice(0, 999)}…`;
}

async function callTelegramDocument(params: {
  token: string;
  chatId: string;
  messageThreadId: number | null;
  buffer: Buffer;
  filename: string;
  caption: string;
  replyMarkup?: TgInlineKeyboard | null;
}): Promise<{ message_id: number }> {
  const url = `https://api.telegram.org/bot${params.token}/sendDocument`;
  for (let attempt = 0; ; attempt++) {
    const form = new FormData();
    form.append("chat_id", params.chatId);
    if (params.messageThreadId) form.append("message_thread_id", String(params.messageThreadId));
    form.append("document", new Blob([new Uint8Array(params.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), params.filename);
    form.append("caption", params.caption);
    form.append("parse_mode", "HTML");
    if (params.replyMarkup) form.append("reply_markup", JSON.stringify(params.replyMarkup));

    const res = await fetch(url, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) });
    const body = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: { message_id: number };
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
    } | null;

    if (body?.ok && body.result) return body.result;
    const code = body?.error_code ?? res.status;
    const desc = body?.description ?? res.statusText ?? "Telegram API error";
    const retryAfter = body?.parameters?.retry_after;
    if (code === 429 && retryAfter && attempt < 2) {
      await new Promise((r) => setTimeout(r, Math.min(retryAfter, 15) * 1000));
      continue;
    }
    throw new TgApiError(`telegram sendDocument: ${code} ${desc}`, code, desc);
  }
}

export async function sendResReportToTelegram(
  tenantId: number,
  opts: {
    year?: number;
    month?: number;
    dateYmd?: string;
    chatIdOverride?: string;
    force?: boolean;
    trigger: "cron" | "manual";
    actorUserId?: number | null;
  }
): Promise<ResSendResult> {
  const { stored, timezone } = await getResTelegramSettingsRaw(tenantId);
  const token = effectiveBotToken(stored);
  const chatId = effectiveChatId(stored, opts.chatIdOverride);
  if (!token) throw new Error("BOT_TOKEN_MISSING");
  if (!chatId) throw new Error("CHAT_ID_MISSING");

  const now = new Date();
  const todayLocal = ymdInTimeZone(now, timezone);
  const reportDateYmd = opts.dateYmd || resolveDefaultReportDate(now, timezone, stored.dateMode);

  const generated = await generateResReportForTenant(tenantId, {
    year: opts.year,
    month: opts.month,
    reportDateYmd,
    sheetNameMode: stored.sheetNameMode,
    includeVacantSlots: stored.includeVacantSlots,
    includeHelperSheets: stored.includeHelperSheets
  });

  const isCustomChat = Boolean(opts.chatIdOverride?.trim() && opts.chatIdOverride.trim() !== stored.chatId.trim());
  const threadId = isCustomChat ? null : stored.messageThreadId;
  const share = buildResTelegramShare(tenantId, stored, generated.summary, reportDateYmd);
  const caption = formatResTelegramCaption(
    generated.summary,
    generated.data.tenantName,
    stored.captionTemplate,
    share?.webUrl ?? ""
  );
  const replyMarkup = share?.telegramKeyboard ?? null;
  try {
    const msg = await callTelegramDocument({
      token,
      chatId,
      messageThreadId: threadId,
      buffer: generated.buffer,
      filename: generated.filename,
      caption,
      replyMarkup
    });
    if (opts.trigger === "cron" || !isCustomChat) {
      await recordResSendOutcome(tenantId, {
        sentDateYmd: opts.trigger === "cron" ? todayLocal : undefined,
        messageId: msg.message_id,
        error: null
      });
    }
    await appendTenantAuditEvent({
      tenantId,
      actorUserId: opts.actorUserId ?? null,
      entityType: AuditEntityType.payroll,
      entityId: RES_SETTINGS_KEY,
      action: `payroll.res_report.send.${opts.trigger}`,
      payload: { filename: generated.filename, chatId, messageId: msg.message_id, reportDateYmd }
    });
    return {
      ok: true,
      filename: generated.filename,
      chatId,
      messageThreadId: threadId,
      messageId: msg.message_id,
      summary: generated.summary
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn({ tenantId, chatId, trigger: opts.trigger, err: msg }, "RES Telegram send failed");
    await recordResSendOutcome(tenantId, { error: msg }).catch(() => undefined);
    throw err;
  }
}

function buildResTelegramShare(
  tenantId: number,
  stored: ResTelegramSettingsStored,
  summary: ResSummaryMetrics,
  reportDateYmd: string
): { webUrl: string; telegramKeyboard: TgInlineKeyboard | null } | null {
  if (!stored.includeWebLink) return null;
  const origins = resolveResPublicOrigins(stored);
  if (!origins.appOrigin) return null;
  try {
    const link = createResShareLink({
      tenantId,
      year: summary.year,
      month: summary.month,
      reportDateYmd,
      tokenVersion: stored.shareTokenVersion,
      includeVacantSlots: stored.includeVacantSlots,
      includeHelperSheets: stored.includeHelperSheets,
      ttlHours: stored.shareTtlHours,
      secret: resShareSigningSecret(),
      appOrigin: origins.appOrigin,
      apiOrigin: origins.apiOrigin,
      allowLocal: false
    });
    return link.webUrl ? { webUrl: link.webUrl, telegramKeyboard: link.telegramKeyboard } : null;
  } catch {
    return null;
  }
}

export async function sendResTestMessage(
  tenantId: number,
  chatIdOverride?: string
): Promise<{ ok: true; chatId: string; messageId: number }> {
  const { stored } = await getResTelegramSettingsRaw(tenantId);
  const token = effectiveBotToken(stored);
  const chatId = effectiveChatId(stored, chatIdOverride);
  if (!token) throw new Error("BOT_TOKEN_MISSING");
  if (!chatId) throw new Error("CHAT_ID_MISSING");

  const isCustomChat = Boolean(chatIdOverride?.trim() && chatIdOverride.trim() !== stored.chatId.trim());
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      ...(stored.messageThreadId && !isCustomChat ? { message_thread_id: stored.messageThreadId } : {}),
      text: "✅ <b>SALEC</b>: Kunlik РЕС Excel hisoboti uchun Telegram aloqasi muvaffaqiyatli tekshirildi.",
      parse_mode: "HTML"
    }),
    signal: AbortSignal.timeout(15_000)
  });
  const body = (await res.json().catch(() => null)) as { ok?: boolean; result?: { message_id: number }; error_code?: number; description?: string } | null;
  if (!body?.ok || !body.result) {
    throw new TgApiError(`telegram sendMessage: ${body?.error_code ?? res.status} ${body?.description ?? res.statusText}`, body?.error_code ?? res.status, body?.description ?? res.statusText);
  }
  return { ok: true, chatId, messageId: body.result.message_id };
}
