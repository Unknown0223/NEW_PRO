import { prisma } from "../../config/database";
import { logger } from "../../config/logger";
import { withLockedTenantSettings } from "../tenant-settings/tenant-settings.atomic";
import { buildKassaPng, buildSalesPng } from "./daily-report.image";
import { loadDailyReportFacts } from "./daily-report.query";
import { getResTelegramSettingsRaw } from "../payroll/res-report/res-report.settings";
import { isValidYmd, resolveDefaultReportDate } from "../payroll/res-report/res-report.settings.pure";
import { generateResReportForTenant } from "../payroll/res-report/res-report.xlsx";
import {
  applyDailyReportPatch,
  buildKassaSheet,
  buildSalesSheet,
  formatReportDate,
  maskDailyReportSettings,
  parseDailyReportSettings,
  reportBusinessDate,
  shouldSendReport,
  type DailyReportPatch,
  type DailyReportSettings
} from "./daily-report.pure";

const SETTINGS_KEY = "dailyTelegramReports";

function rootOf(settings: unknown): Record<string, unknown> {
  if (settings != null && typeof settings === "object" && !Array.isArray(settings)) {
    return settings as Record<string, unknown>;
  }
  return {};
}

export async function getDailyReportSettings(tenantId: number): Promise<DailyReportSettings> {
  const row = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } });
  return parseDailyReportSettings(rootOf(row?.settings)[SETTINGS_KEY]);
}

export async function saveDailyReportSettings(tenantId: number, patch: DailyReportPatch) {
  let saved = parseDailyReportSettings(null);
  await withLockedTenantSettings(tenantId, (current) => {
    saved = applyDailyReportPatch(parseDailyReportSettings(current[SETTINGS_KEY]), patch);
    return { ...current, [SETTINGS_KEY]: saved };
  });
  return maskDailyReportSettings(saved);
}

async function markSent(tenantId: number, kind: "kassa" | "sales", iso: string) {
  await withLockedTenantSettings(tenantId, (current) => {
    const parsed = parseDailyReportSettings(current[SETTINGS_KEY]);
    const next = kind === "kassa" ? { ...parsed, lastKassaDate: iso } : { ...parsed, lastSalesDate: iso };
    return { ...current, [SETTINGS_KEY]: next };
  });
}

async function sendPhoto(token: string, chatId: string, filename: string, body: Buffer, caption: string) {
  const fd = new FormData();
  fd.append("chat_id", chatId);
  fd.append("caption", caption);
  fd.append("photo", new Blob([new Uint8Array(body)], { type: "image/png" }), filename);
  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: "POST", body: fd });
  if (!res.ok) return false;
  const json = (await res.json()) as { ok?: boolean };
  return json.ok === true;
}

async function sendDocument(token: string, chatId: string, filename: string, body: Buffer, caption: string) {
  const fd = new FormData();
  fd.append("chat_id", chatId);
  fd.append("caption", caption);
  fd.append(
    "document",
    new Blob([new Uint8Array(body)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }),
    filename
  );
  const res = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: "POST", body: fd });
  if (!res.ok) return false;
  const json = (await res.json()) as { ok?: boolean };
  return json.ok === true;
}

export async function deliverZpDashboard(tenantId: number, reportDateYmd?: string) {
  const settings = await getDailyReportSettings(tenantId);
  if (!settings.botToken) throw new Error("NO_TOKEN");
  if (settings.chatIds.length === 0) throw new Error("NO_CHAT");
  const { stored, timezone } = await getResTelegramSettingsRaw(tenantId);
  const dateYmd = isValidYmd(reportDateYmd)
    ? reportDateYmd
    : resolveDefaultReportDate(new Date(), timezone, stored.dateMode);
  const { buffer, filename, data } = await generateResReportForTenant(tenantId, {
    reportDateYmd: dateYmd,
    includeHelperSheets: stored.includeHelperSheets,
    includeVacantSlots: stored.includeVacantSlots,
    sheetNameMode: stored.sheetNameMode
  });
  const caption = `ZP hisoboti ${data.mainSheetName}`;
  let sent = 0;
  for (const chatId of settings.chatIds) {
    const ok = await sendDocument(settings.botToken, chatId, filename, buffer, caption);
    if (ok) sent += 1;
  }
  if (sent !== settings.chatIds.length) throw new Error("TELEGRAM_FAILED");
  return { sent, chats: settings.chatIds.length, sheet: data.mainSheetName };
}

export async function deliverDailyReport(tenantId: number, kind: "kassa" | "sales", iso: string) {
  const settings = await getDailyReportSettings(tenantId);
  if (!settings.botToken) throw new Error("NO_TOKEN");
  if (settings.chatIds.length === 0) throw new Error("NO_CHAT");
  const facts = await loadDailyReportFacts(tenantId, iso);
  const stamp = formatReportDate(iso);
  const photo =
    kind === "kassa"
      ? {
          name: `kassa-${stamp}.png`,
          caption: `Kassa hisoboti ${stamp}`,
          body: await buildKassaPng(iso, buildKassaSheet(facts))
        }
      : {
          name: `savdo-${stamp}.png`,
          caption: `Savdo hisoboti ${stamp}`,
          body: await buildSalesPng(
            iso,
            buildSalesSheet({
              branchOrder: facts.branchOrder,
              sales: facts.sales,
              refunds: facts.refunds,
              kirim: facts.kirim,
              pieces: facts.pieces
            })
          )
        };
  let sent = 0;
  for (const chatId of settings.chatIds) {
    const ok = await sendPhoto(settings.botToken, chatId, photo.name, photo.body, photo.caption);
    if (ok) sent += 1;
  }
  if (sent !== settings.chatIds.length) throw new Error("TELEGRAM_FAILED");
  await markSent(tenantId, kind, iso);
  if (kind === "sales") {
    try {
      await deliverZpDashboard(tenantId, iso);
    } catch (err) {
      logger.warn({ err, tenantId }, "daily ZP excel send failed");
    }
  }
  return { sent, chats: settings.chatIds.length, date: iso };
}
export async function runDueDailyReports(now = new Date()) {
  const tenants = await prisma.tenant.findMany({
    where: { is_active: true },
    select: { id: true, settings: true }
  });
  for (const tenant of tenants) {
    const settings = parseDailyReportSettings(rootOf(tenant.settings)[SETTINGS_KEY]);
    if (!settings.enabled || !settings.botToken || settings.chatIds.length === 0) continue;
    const jobs: Array<"kassa" | "sales"> = [];
    if (shouldSendReport({ now, timeHm: settings.kassaTime, lastBusinessDate: settings.lastKassaDate }).send) {
      jobs.push("kassa");
    }
    if (shouldSendReport({ now, timeHm: settings.salesTime, lastBusinessDate: settings.lastSalesDate }).send) {
      jobs.push("sales");
    }
    for (const kind of jobs) {
      const iso = reportBusinessDate(now);
      if (!iso) continue;
      try {
        await deliverDailyReport(tenant.id, kind, iso);
      } catch (err) {
        logger.warn({ err, tenantId: tenant.id, kind }, "daily report send failed");
      }
    }
  }
}
