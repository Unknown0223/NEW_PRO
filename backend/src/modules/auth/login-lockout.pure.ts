/** Progressive account lockout after failed password attempts. */
export const LOGIN_LOCKOUT_DELAYS_MS = [
  0,
  0,
  0,
  30_000,
  120_000,
  900_000,
  3_600_000
] as const;

export type LoginLockoutDecision =
  | { action: "allow" }
  | { action: "reject_locked"; retryAfterMs: number };

export function decideLoginLockout(args: {
  nowMs: number;
  lockedUntilMs: number | null;
}): LoginLockoutDecision {
  if (args.lockedUntilMs == null || args.lockedUntilMs <= args.nowMs) {
    return { action: "allow" };
  }
  return {
    action: "reject_locked",
    retryAfterMs: args.lockedUntilMs - args.nowMs
  };
}

/** `failCount` — shu muvaffaqiyatsiz urinishdan keyingi jami son. */
export function nextLockedUntilMs(failCount: number, nowMs: number): number | null {
  const idx = Math.min(Math.max(failCount, 0), LOGIN_LOCKOUT_DELAYS_MS.length - 1);
  const delay = LOGIN_LOCKOUT_DELAYS_MS[idx] ?? 0;
  return delay > 0 ? nowMs + delay : null;
}

export function resetLockoutFields(): { failed_login_count: number; locked_until: null } {
  return { failed_login_count: 0, locked_until: null };
}

/** Access users list / detail — lock holati API maydonlari. */
export function loginLockFieldsForApi(args: {
  failedLoginCount: number;
  lockedUntil: Date | null;
  nowMs?: number;
}): {
  failed_login_count: number;
  locked_until: string | null;
  login_locked: boolean;
} {
  const nowMs = args.nowMs ?? Date.now();
  const lockedUntilMs = args.lockedUntil ? args.lockedUntil.getTime() : null;
  const locked =
    decideLoginLockout({ nowMs, lockedUntilMs }).action === "reject_locked";
  return {
    failed_login_count: args.failedLoginCount,
    locked_until: args.lockedUntil ? args.lockedUntil.toISOString() : null,
    login_locked: locked
  };
}

/** `throw new Error(accountLockedErrorCode(ms))` — route parse qiladi. */
export function accountLockedErrorCode(retryAfterMs: number): string {
  return `ACCOUNT_LOCKED:${Math.max(0, Math.ceil(retryAfterMs))}`;
}

export function parseAccountLockedErrorCode(msg: string): number | null {
  if (msg === "ACCOUNT_LOCKED") return null;
  if (!msg.startsWith("ACCOUNT_LOCKED:")) return null;
  const n = Number(msg.slice("ACCOUNT_LOCKED:".length));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Login UI / 429 message — qolgan vaqt bilan. */
export function formatLoginLockoutMessageRu(retryAfterMs: number): string {
  const sec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  if (sec < 60) {
    return `Слишком много неудачных попыток. Повторите через ${sec} с.`;
  }
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (min < 60) {
    return remSec > 0
      ? `Слишком много неудачных попыток. Повторите через ${min} мин ${remSec} с.`
      : `Слишком много неудачных попыток. Повторите через ${min} мин.`;
  }
  const h = Math.floor(min / 60);
  const remMin = min % 60;
  return remMin > 0
    ? `Слишком много неудачных попыток. Повторите через ${h} ч ${remMin} мин.`
    : `Слишком много неудачных попыток. Повторите через ${h} ч.`;
}
