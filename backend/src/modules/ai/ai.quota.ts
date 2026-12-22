/**
 * AI Assistant — kunlik foydalanish hisobi (kvota).
 *
 * Redis mavjud bo‘lsa — `INCR` + `EXPIRE` (PM2 cluster’da umumiy hisob).
 * Redis yo‘q bo‘lsa — jarayon ichidagi Map (dev/test uchun).
 *
 * Muhim: kvota **hech qachon** xatoni foydalanuvchiga «500» qilib
 * qaytarmaydi — muammo bo‘lsa `allowed: true` (fail-open) ishlatiladi,
 * chunki yordamchi to‘liq yopilib qolmasligi kerak.
 */
import { getRedisForApp } from "../../lib/redis-cache";
import {
  quotaState,
  secondsUntilDayEnd,
  usageDayKey,
  type AiUsageKind,
  type QuotaState
} from "./ai.limits";

type Counter = { count: number; expiresAt: number };

const counters = new Map<string, Counter>();
const MAX_ENTRIES = 5_000;

function cleanup(now: number): void {
  if (counters.size < MAX_ENTRIES) return;
  for (const [key, value] of counters) {
    if (value.expiresAt <= now) counters.delete(key);
  }
  if (counters.size >= MAX_ENTRIES) {
    const first = counters.keys().next().value;
    if (first) counters.delete(first);
  }
}

function counterKey(tenantId: number, userId: number, kind: AiUsageKind, day: string): string {
  return `salec:ai:q:${tenantId}:${userId}:${kind}:${day}`;
}

/** Joriy hisobni o‘qiydi (oshirmaydi). */
export async function peekQuota(input: {
  tenantId: number;
  userId: number;
  kind: AiUsageKind;
  limit: number;
  now?: Date;
}): Promise<QuotaState> {
  const now = input.now ?? new Date();
  const key = counterKey(input.tenantId, input.userId, input.kind, usageDayKey(now));
  let used = 0;
  try {
    const redis = await getRedisForApp();
    const raw = await redis.call("GET", key);
    used = Number(raw ?? 0) || 0;
  } catch {
    const entry = counters.get(key);
    if (entry && entry.expiresAt > Date.now()) used = entry.count;
  }
  return quotaState(input.kind, used, input.limit);
}

/**
 * Bitta amalni hisobga oladi.
 *
 * @returns `allowed: false` — chegara tugagan (amal bajarilmaydi).
 */
export async function consumeQuota(input: {
  tenantId: number;
  userId: number;
  kind: AiUsageKind;
  limit: number;
  now?: Date;
}): Promise<QuotaState & { allowed: boolean }> {
  const now = input.now ?? new Date();
  const ttl = secondsUntilDayEnd(now);
  const key = counterKey(input.tenantId, input.userId, input.kind, usageDayKey(now));

  if (input.limit <= 0) {
    return { ...quotaState(input.kind, 0, 0), allowed: true };
  }

  try {
    const redis = await getRedisForApp();
    const value = await redis.call("INCR", key);
    const used = Number(value ?? 1) || 1;
    if (used === 1) {
      await redis.call("EXPIRE", key, String(ttl));
    }
    const state = quotaState(input.kind, used, input.limit);
    return { ...state, allowed: state.used <= state.limit };
  } catch {
    const nowMs = Date.now();
    cleanup(nowMs);
    const entry = counters.get(key);
    const count = entry && entry.expiresAt > nowMs ? entry.count + 1 : 1;
    counters.set(key, { count, expiresAt: nowMs + ttl * 1000 });
    const state = quotaState(input.kind, count, input.limit);
    return { ...state, allowed: state.used <= state.limit };
  }
}

/** Testlar uchun. */
export function resetQuotaStore(): void {
  counters.clear();
}
