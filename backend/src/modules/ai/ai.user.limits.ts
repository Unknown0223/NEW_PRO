/**
 * Shaxsiy chegaralar (`ai_user_limits`) — admin tomonidan tasdiqlangan
 * kvota oshirish so‘rovlari shu yerda saqlanadi.
 *
 * Yozuv `expires_at` bilan bo‘lishi mumkin — muddati o‘tsa e’tiborsiz
 * qoldiriladi (yangi oy = yangi chegara).
 */
import { prisma } from "../../config/database";
import { LIMIT_MAX, LIMIT_MIN, type AiLimitPolicy, type AiUsageKind } from "./ai.limits";

const CACHE_TTL_MS = 30_000;
const KINDS: AiUsageKind[] = ["ask", "write", "voice", "export"];

type CacheEntry = { value: Partial<AiLimitPolicy> | null; at: number };
const cache = new Map<string, CacheEntry>();

function cacheKey(tenantId: number, userId: number): string {
  return `${tenantId}:${userId}`;
}

/** Joriy foydalanuvchi uchun shaxsiy chegaralar (yo‘q bo‘lsa `null`). */
export async function loadUserLimits(
  tenantId: number,
  userId: number,
  now: Date = new Date()
): Promise<Partial<AiLimitPolicy> | null> {
  const key = cacheKey(tenantId, userId);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;
  try {
    const rows = await prisma.aiUserLimit.findMany({
      where: { tenant_id: tenantId, user_id: userId }
    });
    const limits: Partial<AiLimitPolicy> = {};
    for (const row of rows) {
      if (!KINDS.includes(row.kind as AiUsageKind)) continue;
      if (row.expires_at && row.expires_at.getTime() <= now.getTime()) continue;
      const limit = Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, Math.round(row.limit)));
      limits[row.kind as AiUsageKind] = limit;
    }
    const value = Object.keys(limits).length > 0 ? limits : null;
    cache.set(key, { value, at: Date.now() });
    return value;
  } catch {
    return cached?.value ?? null;
  }
}

/** Shaxsiy chegarani yozadi (tasdiqlangandan keyin). */
export async function saveUserLimit(input: {
  tenantId: number;
  userId: number;
  kind: AiUsageKind;
  limit: number;
  expiresAt?: Date | null;
}): Promise<void> {
  const limit = Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, Math.round(input.limit)));
  await prisma.aiUserLimit.upsert({
    where: {
      tenant_id_user_id_kind: {
        tenant_id: input.tenantId,
        user_id: input.userId,
        kind: input.kind
      }
    },
    create: {
      tenant_id: input.tenantId,
      user_id: input.userId,
      kind: input.kind,
      limit,
      expires_at: input.expiresAt ?? null
    },
    update: { limit, expires_at: input.expiresAt ?? null }
  });
  cache.delete(cacheKey(input.tenantId, input.userId));
}

/** Keshni tozalash (testlar / tasdiqlashdan keyin). */
export function invalidateUserLimits(tenantId?: number, userId?: number): void {
  if (tenantId === undefined) {
    cache.clear();
    return;
  }
  if (userId === undefined) {
    for (const key of [...cache.keys()]) {
      if (key.startsWith(`${tenantId}:`)) cache.delete(key);
    }
    return;
  }
  cache.delete(cacheKey(tenantId, userId));
}
