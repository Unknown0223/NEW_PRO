/** AI Assistant — tool run → foydalanuvchi javobi (AiAnswer shaklda). */
import { AI_CONFIG } from "./ai.config";
import { emptyFoundMessage, humanDeniedMessage, isHelpQuestion, unknownAsk } from "./ai.answer.ux";
import { genericTable } from "./ai.format";
import { chrome, domainLabel } from "./ai.labels";
import type { CapabilityItem } from "./ai.registry";
import { examplesForCapabilities, getTool } from "./ai.registry";
import { questionAwareTitle, toolTitle } from "./ai.titles";
import type { AiActor, AiAnswer, AiParams, AiSlots, AiToolRun } from "./ai.types";

export type AnswerFromRunInput = {
  actor: AiActor;
  toolId: string;
  run: AiToolRun;
  intent: string;
  slots: Record<string, unknown>;
  question?: string;
  /** Chat preview limti; eksport uchun kattaroq beriladi. */
  maxRows?: number;
};

function asSlots(slots: Record<string, unknown>, question: string): AiSlots {
  return { raw: question, ...(slots as Partial<AiSlots>) } as AiSlots;
}

/** Bo‘sh plan / salom / noma’lum savol — soxta 404 o‘rniga yordam. */
export function answerForEmptyPlan(input: {
  intent: string;
  missing: string[];
  capabilities: CapabilityItem[];
  durationMs: number;
  question?: string;
}): AiAnswer {
  const ui = chrome();
  const allowed = input.capabilities.filter((c) => c.allowed);
  const examples = examplesForCapabilities(input.capabilities).slice(0, 5);
  const question = input.question ?? "";
  const isHelp = input.intent === "help.capabilities" && (!question || isHelpQuestion(question));
  const title = isHelp ? ui.helpTitle : ui.clarifyTitle;
  const lead = isHelp
    ? ui.helpLead
    : question && input.intent === "help.capabilities"
      ? unknownAsk(question)
      : (input.missing[0] ?? ui.clarifyLead);
  const summary = [lead, examples.length ? `${ui.examplePrefix}: ${examples.slice(0, 3).join(" · ")}` : ""].filter(
    Boolean
  );
  return {
    title,
    intent: input.intent,
    summary,
    lines: summary,
    groups: [
      {
        title: ui.capsTitle,
        summary: ui.capsSummary(allowed.length),
        columns: [...ui.capsCols],
        rows: allowed.slice(0, 24).map((c) => [domainLabel(c.domain), c.title])
      }
    ],
    actions: [],
    denied: [],
    meta: {
      tools: ["help.capabilities"],
      durationMs: input.durationMs,
      period: {},
      truncated: allowed.length > 24
    }
  };
}

/**
 * Bajarilgan tool run’ini foydalanuvchi uchun qabul qilinadigan javobga aylantiradi.
 * Barcha javoblar AiAnswer shaklida: { title, lines?, groups? }.
 */
export function answerFromRun(input: AnswerFromRunInput): {
  title: string;
  lines?: string[];
  groups?: Array<{
    title: string;
    summary?: string;
    columns: string[];
    rows: string[][];
    truncated?: boolean;
  }>;
  truncated?: boolean;
} {
  const ui = chrome();
  const { run, toolId, slots } = input;
  if (run.status === "denied") {
    return { title: ui.deniedTitle, lines: [humanDeniedMessage(run.message, ui.deniedLine)] };
  }
  if (run.status === "error") {
    return {
      title: ui.errorTitle,
      lines: [humanDeniedMessage(run.message, ui.errorLine), ui.elapsed(run.durationMs)]
    };
  }
  const payload = run.payload ?? {};
  const maxRows = Math.max(1, input.maxRows ?? AI_CONFIG.chatPreviewRows);
  const tool = getTool(toolId);
  const question = input.question ?? "";
  const fallback = toolTitle(toolId, tool?.title ?? (ui.metric === "Показатель" ? "Результат" : "Natija"));
  const formatted = tool?.format
    ? tool.format(payload, slots as AiParams)
    : genericTable(payload, {
        title: fallback,
        source: toolId,
        maxRows
      });
  const title = question
    ? questionAwareTitle({
        intent: input.intent === toolId || !input.intent ? toolId : input.intent,
        question,
        slots: asSlots(slots, question),
        fallback: formatted.title || fallback
      })
    : toolTitle(toolId, formatted.title || fallback);
  const groupTitle =
    input.intent && input.intent !== toolId ? toolTitle(toolId, formatted.title || fallback) : title;
  const truncated = Boolean(formatted.truncated) || formatted.rows.length > maxRows;
  const empty = formatted.rows.length === 0;
  const summary = empty ? emptyFoundMessage(groupTitle) : formatted.summary;
  const table = {
    ...formatted,
    title: groupTitle,
    summary,
    rows: formatted.rows.slice(0, maxRows),
    truncated
  };
  const lines = table.summary ? [table.summary] : [];
  if (truncated && !/excel|xlsx|batafsil|preview/i.test(table.summary ?? "")) {
    lines.push(ui.previewCap(maxRows));
  }
  return { title, groups: [table], lines, truncated };
}
