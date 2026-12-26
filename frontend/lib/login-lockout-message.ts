/** Login qulfi — foydalanuvchiga qolgan kutish vaqti. */

/** Qisqa muddat: `12 с`, `2 мин 5 с`, `1 ч 3 мин`. */
export function formatLockRemainingShortRu(retryAfterMs: number): string {
  const sec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  if (sec < 60) return `${sec} с`;
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (min < 60) {
    return remSec > 0 ? `${min} мин ${remSec} с` : `${min} мин`;
  }
  const h = Math.floor(min / 60);
  const remMin = min % 60;
  return remMin > 0 ? `${h} ч ${remMin} мин` : `${h} ч`;
}

export function formatLoginLockoutMessageRu(retryAfterMs: number): string {
  return `Слишком много неудачных попыток. Повторите через ${formatLockRemainingShortRu(retryAfterMs)}.`;
}

export function remainingLockMs(lockUntilMs: number, nowMs = Date.now()): number {
  return Math.max(0, lockUntilMs - nowMs);
}
