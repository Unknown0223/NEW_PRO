/** Phase 10 — ixtiyoriy FAQ RAG. Ma’lumot tool yo‘lini almashtirmaydi. */
import { isHelpQuestion } from "./ai.answer.ux";
import { AI_CONFIG } from "./ai.config";
import { retrieveFaqPgvector } from "./ai.rag.pgvector";
import { retrieveFaqLocal, type FaqHit } from "./ai.rag.retrieve.pure";
import type { AiAnswer } from "./ai.types";

export function shouldTryFaqRag(question: string, intent: string): boolean {
  if (!AI_CONFIG.ragEnabled) return false;
  if (intent !== "help.capabilities") return false;
  const q = (question ?? "").trim();
  if (!q || isHelpQuestion(q)) return false;
  return true;
}

export function faqAnswerFromHit(input: {
  hit: FaqHit;
  durationMs: number;
  nluSource: "rules" | "llm" | "mixed" | "local";
  ragSource: "local" | "pgvector";
}): AiAnswer {
  const lines = [input.hit.chunk.body];
  return {
    title: input.hit.chunk.title,
    intent: "help.capabilities",
    summary: lines,
    lines,
    groups: [
      {
        title: "FAQ",
        summary: input.hit.chunk.title,
        columns: ["Mavzu"],
        rows: [[input.hit.chunk.title]]
      }
    ],
    actions: [],
    denied: [],
    meta: {
      tools: ["rag.faq"],
      durationMs: input.durationMs,
      period: {},
      truncated: false,
      nlu_source: input.nluSource,
      rag_source: input.ragSource
    }
  };
}

/** Bo‘sh help planida FAQ. Topilmasa null — eski yordam javobi qoladi. */
export async function tryFaqRagAnswer(input: {
  question: string;
  intent: string;
  durationMs: number;
  nluSource: "rules" | "llm" | "mixed" | "local";
}): Promise<AiAnswer | null> {
  if (!shouldTryFaqRag(input.question, input.intent)) return null;
  const local = retrieveFaqLocal(input.question);
  const fromPg = await retrieveFaqPgvector(input.question);
  const pick =
    fromPg && (!local || fromPg.score > local.score)
      ? { hit: fromPg, ragSource: "pgvector" as const }
      : local
        ? { hit: local, ragSource: "local" as const }
        : null;
  if (!pick) return null;
  return faqAnswerFromHit({
    hit: pick.hit,
    durationMs: input.durationMs,
    nluSource: input.nluSource,
    ragSource: pick.ragSource
  });
}
