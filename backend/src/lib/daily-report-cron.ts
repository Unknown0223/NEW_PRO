import { runDueDailyReports } from "../modules/daily-reports/daily-report.send";

const CHECK_INTERVAL_MS = 30_000;
let intervalHandle: ReturnType<typeof setInterval> | null = null;

export function enableDailyReportCron(): void {
  if (intervalHandle != null) return;
  intervalHandle = setInterval(() => {
    void import("./cron-redis-lock")
      .then(({ withCronLock }) =>
        withCronLock("daily-reports", 25_000, () => runDueDailyReports().then(() => undefined))
      )
      .catch((err) => {
        console.error("[daily-report-cron]", err);
      });
  }, CHECK_INTERVAL_MS);
  console.log("[daily-report-cron] Timer started");
}

export function disableDailyReportCron(): void {
  if (intervalHandle == null) return;
  clearInterval(intervalHandle);
  intervalHandle = null;
}
