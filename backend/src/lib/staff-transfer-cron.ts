/**
 * Kadr o'tkazish: sanasi kelgan tasdiqlangan so'rovlarni kuchga kiritish va sinov muddati eslatmalari.
 * `CRON_VIA_WORKER=1` bo'lsa worker (`cron_staff_transfer_daily`) bajaradi.
 */
const CHECK_INTERVAL_MS = 60 * 60 * 1000;

let intervalHandle: ReturnType<typeof setInterval> | null = null;

async function tick(): Promise<void> {
  const { runStaffTransferDaily } = await import("../modules/staff-transfer/staff-transfer.probation");
  await runStaffTransferDaily();
}

export function enableStaffTransferCron(): void {
  if (intervalHandle != null) return;
  const run = () =>
    void import("./cron-redis-lock")
      .then(({ withCronLock }) => withCronLock("staff-transfer-daily", CHECK_INTERVAL_MS - 5_000, tick))
      .catch((err) => {
        console.error("[staff-transfer-cron] error:", err);
      });
  intervalHandle = setInterval(run, CHECK_INTERVAL_MS);
  // Ishga tushganda bir marta: server o'chiq turganda sanasi kelganlar kutib qolmasin.
  setTimeout(run, 30_000);
  console.log("[staff-transfer-cron] Timer started (interval = %d ms)", CHECK_INTERVAL_MS);
}

export function disableStaffTransferCron(): void {
  if (intervalHandle != null) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
