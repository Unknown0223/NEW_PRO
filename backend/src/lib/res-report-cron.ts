/**
 * Kunlik «РЕС» Excel hisobotini Telegram guruhga avtomatik yuborish cron'i.
 * Har 5 daqiqada faol tenantlarni tekshiradi; `lastSentDate` orqali kuniga faqat 1 marta,
 * `withCronLock` (Redis) orqali bir nechta instansda dublikatsiz ishlaydi.
 */
import { logger } from "../config/logger";
import { withCronLock } from "./cron-redis-lock";
import {
  effectiveBotToken,
  effectiveChatId,
  listTenantsForResCron
} from "../modules/payroll/res-report/res-report.settings";
import { shouldSendResReportNow } from "../modules/payroll/res-report/res-report.settings.pure";
import { sendResReportToTelegram } from "../modules/payroll/res-report/res-report.telegram";

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;
const LOCK_NAME = "res_report_daily_cron";
const LOCK_TTL_MS = 4 * 60 * 1000;

let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;

export async function runResReportCronTick(now = new Date()): Promise<{ checked: number; sent: number; failed: number }> {
  if (inFlight) return { checked: 0, sent: 0, failed: 0 };
  inFlight = true;
  let checked = 0;
  let sent = 0;
  let failed = 0;
  try {
    await withCronLock(LOCK_NAME, LOCK_TTL_MS, async () => {
      const candidates = await listTenantsForResCron();
      checked = candidates.length;
      for (const c of candidates) {
        const hasToken = effectiveBotToken(c.stored).length > 0;
        const chatId = effectiveChatId(c.stored);
        if (!shouldSendResReportNow(c.stored, now, c.timezone, hasToken, chatId)) continue;
        try {
          const res = await sendResReportToTelegram(c.tenantId, { trigger: "cron" });
          if (res.ok) {
            sent += 1;
            logger.info({ tenantId: c.tenantId, chatId: res.chatId, filename: res.filename }, "res-report daily sent");
          }
        } catch (err) {
          failed += 1;
          logger.error(
            { tenantId: c.tenantId, err: err instanceof Error ? err.message : String(err) },
            "res-report daily cron tenant failed"
          );
        }
      }
    });
  } finally {
    inFlight = false;
  }
  return { checked, sent, failed };
}

export function enableResReportCron(): void {
  if (timer != null) return;
  const raw = Number.parseInt(process.env.RES_REPORT_CRON_MS ?? String(DEFAULT_INTERVAL_MS), 10);
  const intervalMs = Number.isFinite(raw) && raw >= 30_000 ? raw : DEFAULT_INTERVAL_MS;
  timer = setInterval(() => {
    void runResReportCronTick().catch((err) =>
      logger.error({ err: err instanceof Error ? err.message : String(err) }, "res-report cron tick error")
    );
  }, intervalMs);
  logger.info({ intervalMs }, "RES daily Telegram report cron enabled");
}

export function disableResReportCron(): void {
  if (timer != null) {
    clearInterval(timer);
    timer = null;
  }
}
