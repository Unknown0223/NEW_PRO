/**
 * AI Assistant — tenant darajasidagi kunlik chegaralar («Sozlamalar → AI yordamchi»).
 *
 * Qiymatlar `tenant.settings.ai_assistant.limits` ichida saqlanadi:
 *
 * ```json
 * { "ai_assistant": { "limits": { "ask": 400, "write": 80 } } }
 * ```
 *
 * O‘qish keshi 30 sekund — har bir savolda DB ga bormaslik uchun.
 * Saqlash `withLockedTenantSettings` orqali (parallel yozuvlar yo‘qolmaydi).
 */
import { prisma } from "../../config/database";
import { withLockedTenantSettings } from "../tenant-settings/tenant-settings.atomic";
import { asRecord } from "../tenant-settings/tenant-settings.shared";
import { sanitizeLimits, type AiLimitPolicy } from "./ai.limits";

const AI_SETTINGS_KEY = "ai_assistant";
const CACHE_TTL_MS = 30_000;

type CacheEntry = { value: Partial<AiLimitPolicy> | null; at: number };

const cache = new Map<number, CacheEntry>();
const monthlyCache = new Map<number, CacheEntry>();
const planCache = new Map<number, { value: string | null; at: number }>();

/** Oylik chegaralar (ixtiyoriy; bo‘lmasa kunlik × 30). */
function readMonthlyFromSettings(settings: unknown): Partial<AiLimitPolicy> | null {
  const root = asRecord(settings);
  const block = asRecord(root[AI_SETTINGS_KEY]);
  if (block.monthly === undefined || block.monthly === null) return null;
  const clean = sanitizeLimits(block.monthly);
  return Object.keys(clean).length > 0 ? clean : null;
}

function readLimitsFromSettings(settings: unknown): Partial<AiLimitPolicy> | null {
  const root = asRecord(settings);
  const block = asRecord(root[AI_SETTINGS_KEY]);
  if (block.limits === undefined || block.limits === null) return null;
  const clean = sanitizeLimits(block.limits);
  return Object.keys(clean).length > 0 ? clean : null;
}

/** Tenant chegaralarini o‘qiydi (yo‘q bo‘lsa `null` — standart qo‘llanadi). */
export async function loadTenantLimits(tenantId: number): Promise<Partial<AiLimitPolicy> | null> {
  const now = Date.now();
  const cached = cache.get(tenantId);
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.value;
  try {
    const row = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true }
    });
    const value = row ? readLimitsFromSettings(row.settings) : null;
    cache.set(tenantId, { value, at: now });
    return value;
  } catch {
    /* DB xatosi — keshdagi eski qiymat yoki standart. */
    return cached?.value ?? null;
  }
}

/** Oylik chegaralarni o‘qiydi (yo‘q bo‘lsa `null`). */
export async function loadTenantMonthly(tenantId: number): Promise<Partial<AiLimitPolicy> | null> {
  const now = Date.now();
  const cached = monthlyCache.get(tenantId);
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.value;
  try {
    const row = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true }
    });
    const value = row ? readMonthlyFromSettings(row.settings) : null;
    monthlyCache.set(tenantId, { value, at: now });
    return value;
  } catch {
    return cached?.value ?? null;
  }
}

/** Tarif nomi (`tenant.plan`) — chegaraga koeffitsiyent beradi. */
export async function loadTenantPlan(tenantId: number): Promise<string | null> {
  const now = Date.now();
  const cached = planCache.get(tenantId);
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.value;
  try {
    const row = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } });
    const value = row?.plan ?? null;
    planCache.set(tenantId, { value, at: now });
    return value;
  } catch {
    return cached?.value ?? null;
  }
}

/** Tenant chegaralarini saqlaydi (`null` — standartga qaytarish). */
export async function saveTenantLimits(
  tenantId: number,
  limits: unknown
): Promise<Partial<AiLimitPolicy> | null> {
  const clean = sanitizeLimits(limits);
  const value = Object.keys(clean).length > 0 ? clean : null;
  await withLockedTenantSettings(tenantId, (current) => {
    const next = { ...current };
    const block = { ...asRecord(current[AI_SETTINGS_KEY]) };
    if (value) block.limits = value;
    else delete block.limits;
    next[AI_SETTINGS_KEY] = block;
    return next;
  });
  cache.set(tenantId, { value, at: Date.now() });
  return value;
}

/** Sozlama o‘zgarganda keshni tozalash (testlar ham ishlatadi). */
export function invalidateTenantLimits(tenantId?: number): void {
  if (tenantId === undefined) {
    cache.clear();
    monthlyCache.clear();
    planCache.clear();
    return;
  }
  cache.delete(tenantId);
  monthlyCache.delete(tenantId);
  planCache.delete(tenantId);
}
