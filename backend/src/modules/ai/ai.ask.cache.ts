/**
 * AI savol javobi uchun kesh qatlami (Faza 3.4).
 *
 * Faqat **o‘qish** tool’lari keshlanadi; kalit tenant + kun + ruxsat to‘plami
 * + tool parametrlaridan yasaladi. Amal bajarilgach `ai.confirm` keshni
 * tozalaydi (`invalidateAnswerCache`).
 */
import { getTool } from "./ai.registry";
import { readCachedAnswer, writeCachedAnswer } from "./ai.cache";
import { cacheKey, callsSignature, isCacheable } from "./ai.cache.pure";
import type { AiAnswer, AiToolCall } from "./ai.types";

export type CachedCall = Pick<AiToolCall, "tool"> & { params: Record<string, unknown> };

function allReadCalls(calls: ReadonlyArray<{ tool: string }>): boolean {
  return calls.every((call) => getTool(call.tool)?.kind === "read");
}

/** Kesh kaliti — keshlash mumkin bo‘lmasa bo‘sh satr. */
export function answerCacheKey(input: {
  tenantId: number;
  day: string;
  scope: string;
  question: string;
  calls: ReadonlyArray<{ tool: string; params: Record<string, unknown> }>;
}): string {
  if (!allReadCalls(input.calls)) return "";
  return cacheKey({
    tenantId: input.tenantId,
    day: input.day,
    scope: input.scope,
    question: input.question,
    calls: callsSignature(input.calls)
  });
}

/** Keshdan javob (bo‘lmasa `null`). */
export async function lookupCachedAnswer(
  key: string,
  questionLength: number
): Promise<AiAnswer | null> {
  if (!key) return null;
  const cached = await readCachedAnswer(key);
  if (!cached) return null;
  const ok = isCacheable({
    allRead: true,
    hasActions: Boolean(cached.actions?.length),
    hasExport: Boolean(cached.export),
    denied: cached.denied?.length ?? 0,
    questionLength
  });
  return ok ? cached : null;
}

/** Javobni keshga yozish (faqat xavfsiz o‘qish javoblari). */
export async function storeCachedAnswer(
  key: string,
  answer: AiAnswer,
  questionLength: number
): Promise<void> {
  if (!key) return;
  const ok = isCacheable({
    allRead: true,
    hasActions: answer.actions.length > 0,
    hasExport: Boolean(answer.export),
    denied: answer.denied.length,
    questionLength
  });
  if (ok) await writeCachedAnswer(key, answer);
}

export type { CachedCall as AiCachedCall };
