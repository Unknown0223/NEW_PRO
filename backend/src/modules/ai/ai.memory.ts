/**
 * AI Assistant — suhbat xotirasi (Redis + jarayon ichidagi TTL fallback).
 *
 * Kalit: `salec:ai:conv:{tenantId}:{userId}:{conversationId}`.
 * Boshqa tenant yoki boshqa foydalanuvchi o‘qiy olmaydi.
 */
import { getRedisForApp } from "../../lib/redis-cache";

export type ConversationTurn = {
  user: string;
  assistant: string;
  tools?: string[];
  at: string;
};

export const MEMORY_TTL_SEC = 24 * 60 * 60;
export const MEMORY_MAX_TURNS = 12;
export const MEMORY_MAX_ASSISTANT_CHARS = 800;
export const MEMORY_MAX_USER_CHARS = 800;

const localStore = new Map<string, { turns: ConversationTurn[]; expiresAt: number }>();
const MAX_LOCAL_KEYS = 1_000;

export function memoryKey(tenantId: number, userId: number, conversationId: string): string {
  return `salec:ai:conv:${tenantId}:${userId}:${conversationId}`;
}

export function trimMemoryTurns(
  turns: ConversationTurn[],
  maxTurns: number = MEMORY_MAX_TURNS
): ConversationTurn[] {
  if (turns.length <= maxTurns) return turns;
  return turns.slice(turns.length - maxTurns);
}

export function compactMemoryText(text: string, maxChars: number = MEMORY_MAX_ASSISTANT_CHARS): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 1))}…`;
}

export function compactAssistantSummary(
  input: { title?: string; summary?: string[]; lines?: string[]; tools?: string[] },
  maxChars: number = MEMORY_MAX_ASSISTANT_CHARS
): string {
  const parts: string[] = [];
  if (input.title?.trim()) parts.push(input.title.trim());
  const body = (input.summary?.length ? input.summary : input.lines ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
  if (body.length) parts.push(body.join(" "));
  if (input.tools?.length) parts.push(`[tools: ${input.tools.join(", ")}]`);
  return compactMemoryText(parts.join(" — "), maxChars);
}

function cleanupLocal(now: number): void {
  if (localStore.size < MAX_LOCAL_KEYS) return;
  for (const [k, v] of localStore) {
    if (v.expiresAt <= now) localStore.delete(k);
  }
  if (localStore.size >= MAX_LOCAL_KEYS) {
    const first = localStore.keys().next().value;
    if (first) localStore.delete(first);
  }
}

function parseTurns(raw: string | null): ConversationTurn[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (x): x is ConversationTurn =>
        x != null &&
        typeof x === "object" &&
        typeof x.user === "string" &&
        typeof x.assistant === "string"
    );
  } catch {
    return [];
  }
}

export async function loadConversationMemory(
  tenantId: number,
  userId: number | null,
  conversationId?: string
): Promise<ConversationTurn[]> {
  if (userId == null || !conversationId) return [];
  const key = memoryKey(tenantId, userId, conversationId);
  try {
    const redis = await getRedisForApp();
    const raw = (await redis.call("GET", key)) as string | null;
    return trimMemoryTurns(parseTurns(raw));
  } catch {
    const hit = localStore.get(key);
    if (!hit || hit.expiresAt <= Date.now()) {
      localStore.delete(key);
      return [];
    }
    return trimMemoryTurns(hit.turns);
  }
}

export async function appendConversationTurn(
  tenantId: number,
  userId: number | null,
  conversationId: string | undefined,
  turn: { user: string; assistant: string; tools?: string[] }
): Promise<void> {
  if (userId == null || !conversationId) return;
  const key = memoryKey(tenantId, userId, conversationId);
  const entry: ConversationTurn = {
    user: compactMemoryText(turn.user, MEMORY_MAX_USER_CHARS),
    assistant: compactMemoryText(turn.assistant, MEMORY_MAX_ASSISTANT_CHARS),
    tools: turn.tools?.length ? turn.tools.slice(0, 10) : undefined,
    at: new Date().toISOString()
  };
  try {
    const redis = await getRedisForApp();
    const raw = (await redis.call("GET", key)) as string | null;
    const next = trimMemoryTurns([...parseTurns(raw), entry]);
    await redis.call("SET", key, JSON.stringify(next), "EX", String(MEMORY_TTL_SEC));
  } catch {
    const now = Date.now();
    cleanupLocal(now);
    const prev = localStore.get(key);
    const base = prev && prev.expiresAt > now ? prev.turns : [];
    const next = trimMemoryTurns([...base, entry]);
    localStore.set(key, { turns: next, expiresAt: now + MEMORY_TTL_SEC * 1000 });
  }
}

/** Testlar uchun. */
export function resetMemoryStore(): void {
  localStore.clear();
}
