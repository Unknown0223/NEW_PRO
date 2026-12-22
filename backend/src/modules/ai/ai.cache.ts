/**
 * AI javob keshi (Faza 3.4) — Redis, bo‘lmasa jarayon ichidagi Map.
 *
 * Kesh **faqat o‘qish** javoblari uchun. Tasdiqlangan amaldan keyin
 * tenant keshini tozalaymiz — raqamlar eskirib qolmasin.
 */
import { getRedisForApp } from "../../lib/redis-cache";
import type { AiAnswer } from "./ai.types";
import { CACHE_TTL_SEC } from "./ai.cache.pure";

type Entry = { value: string; expiresAt: number };
const memory = new Map<string, Entry>();
const MAX_ENTRIES = 500;

function cleanup(now: number): void {
  if (memory.size < MAX_ENTRIES) return;
  for (const [key, entry] of memory) {
    if (entry.expiresAt <= now) memory.delete(key);
  }
  if (memory.size >= MAX_ENTRIES) {
    const first = memory.keys().next().value;
    if (first) memory.delete(first);
  }
}

export async function readCachedAnswer(key: string): Promise<AiAnswer | null> {
  try {
    const redis = await getRedisForApp();
    const raw = await redis.call("GET", key);
    if (!raw) return null;
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" ? (parsed as AiAnswer) : null;
  } catch {
    const entry = memory.get(key);
    if (!entry || entry.expiresAt <= Date.now()) return null;
    try {
      return JSON.parse(entry.value) as AiAnswer;
    } catch {
      return null;
    }
  }
}

export async function writeCachedAnswer(key: string, answer: AiAnswer): Promise<void> {
  const json = JSON.stringify(answer);
  /* Katta javoblar keshlanmaydi (xotira tejash). */
  if (json.length > 64_000) return;
  try {
    const redis = await getRedisForApp();
    await redis.call("SET", key, json, "EX", String(CACHE_TTL_SEC));
  } catch {
    cleanup(Date.now());
    memory.set(key, { value: json, expiresAt: Date.now() + CACHE_TTL_SEC * 1000 });
  }
}

/** Tenant keshini tozalash (amal bajarilgandan keyin). */
export async function invalidateAnswerCache(tenantId: number): Promise<void> {
  const prefix = `salec:ai:cache:${tenantId}:`;
  for (const key of [...memory.keys()]) {
    if (key.startsWith(prefix)) memory.delete(key);
  }
  try {
    const redis = await getRedisForApp();
    let cursor = "0";
    do {
      const res = (await redis.call("SCAN", cursor, "MATCH", `${prefix}*`, "COUNT", "200")) as [
        unknown,
        unknown
      ];
      cursor = String(res?.[0] ?? "0");
      const list = Array.isArray(res?.[1]) ? (res[1] as unknown[]).map(String) : [];
      for (const key of list) await redis.call("DEL", key);
    } while (cursor !== "0");
  } catch {
    /* Redis yo‘q — Map allaqachon tozalandi. */
  }
}

/** Testlar uchun. */
export function resetAnswerCache(): void {
  memory.clear();
}
