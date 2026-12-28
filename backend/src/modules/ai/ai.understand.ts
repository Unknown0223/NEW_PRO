/**
 * AI Assistant — bitta understand() kirish nuqtasi.
 * Qoidalar default; zaif/noma’lumda lokal intent model; LLM overlay ask da ixtiyoriy.
 */
import { AI_CONFIG } from "./ai.config";
import { tashkentToday } from "./ai.dates";
import { detectIntent, extractSlots, isKnownIntent, isWriteIntent } from "./ai.intent";
import { predictLocalIntent } from "./ai.intent.model";
import { detectAnswerLocale, type AnswerLocale } from "./ai.locale";
import {
  extractActive,
  extractExportFormat,
  extractPeriod,
  extractSearchTerm,
  extractSku,
  extractStaffKind,
  extractStatus,
  synonymHints
} from "./ai.nlu";
import type { AiSlots } from "./ai.types";

export type UnderstandInput = {
  today?: string;
  locale?: string;
};

export type UnderstandResult = {
  intent: string;
  slots: AiSlots;
  source: "rules" | "local";
  locale: AnswerLocale;
  score: number;
};

/** Ko‘p so‘zli kalit — qoidalar ishonchli. */
const RULES_CONFIDENT = 6;
const LOCAL_MIN_UNKNOWN = 0.1;
const LOCAL_MIN_OVERRIDE = 0.16;
const LOCAL_MIN_WRITE_OVERRIDE = 0.45;

function fillSlots(question: string, today: string, slots: AiSlots): AiSlots {
  const next: AiSlots = { ...slots };
  if (!next.from || !next.to) {
    const period = extractPeriod(question, today);
    if (period?.from && !next.from) next.from = period.from;
    if (period?.to && !next.to) next.to = period.to;
  }
  if (!next.staffKind) next.staffKind = extractStaffKind(question);
  if (!next.search) next.search = extractSearchTerm(question) ?? extractSku(question);
  if (!next.status) next.status = extractStatus(question);
  if (next.active === undefined) next.active = extractActive(question);
  if (!next.exportFormat) {
    const fmt = extractExportFormat(question);
    if (fmt) {
      next.exportFormat = fmt;
      next.wantExport = true;
    }
  }
  return next;
}

function withSynonyms(question: string, match: { intent: string; score: number }): { intent: string; score: number } {
  if (match.score > 0) return match;
  const hints = synonymHints(question);
  if (!hints.length) return match;
  const retry = detectIntent(`${question} ${hints.join(" ")}`);
  return retry.score > match.score ? retry : match;
}

function applyLocal(
  question: string,
  raw: { intent: string; score: number }
): { intent: string; score: number; source: "rules" | "local" } {
  if (raw.score >= RULES_CONFIDENT) {
    return { intent: raw.intent, score: raw.score, source: "rules" };
  }
  if (!AI_CONFIG.modelEnabled) {
    const hinted = withSynonyms(question, raw);
    return { intent: hinted.intent, score: hinted.score, source: "rules" };
  }
  const local = predictLocalIntent(question);
  const hinted = withSynonyms(question, raw);
  if (!local || !isKnownIntent(local.intent)) {
    return { intent: hinted.intent, score: hinted.score, source: "rules" };
  }
  if (raw.score === 0) {
    if (local.intent !== "help.capabilities" && local.confidence >= LOCAL_MIN_UNKNOWN) {
      return { intent: local.intent, score: Math.max(1, Math.round(local.confidence * 10)), source: "local" };
    }
    return { intent: hinted.intent, score: hinted.score, source: "rules" };
  }
  if (local.intent === "help.capabilities") {
    return { intent: raw.intent, score: raw.score, source: "rules" };
  }
  if (isWriteIntent(raw.intent) && local.confidence < LOCAL_MIN_WRITE_OVERRIDE) {
    return { intent: raw.intent, score: raw.score, source: "rules" };
  }
  if (local.intent !== raw.intent && local.confidence >= LOCAL_MIN_OVERRIDE) {
    return { intent: local.intent, score: Math.max(1, Math.round(local.confidence * 10)), source: "local" };
  }
  return { intent: raw.intent, score: raw.score, source: "rules" };
}

/** Savol → intent + slot + til. Qoidalar ishonchli bo‘lsa qoladi; aks holda lokal model. */
export function understand(question: string, input: UnderstandInput = {}): UnderstandResult {
  const today = input.today ?? tashkentToday();
  const locale = detectAnswerLocale(question, input.locale);
  const picked = applyLocal(question, detectIntent(question));
  const slots = fillSlots(question, today, extractSlots(question, today));
  return { intent: picked.intent, slots, source: picked.source, locale, score: picked.score };
}
