/**
 * AI Assistant — javobni boyitish (diagramma, faktlar, keyingi savollar, ovoz).
 *
 * `ai.ask.ts` har bir javobni shu funksiya orqali o‘tkazadi. Shu sababli
 * frontend uchun yagona, to‘liq `AiAnswer` shakli kafolatlanadi va ovozli
 * javob (TTS) ham markazlashgan holda yasaladi.
 */
import { buildCharts } from "./ai.charts";
import { buildClarify, buildFollowUps } from "./ai.followups";
import { buildInsights } from "./ai.insights";
import type { AiAnswer, AiFollowUp, AiVoiceMeta } from "./ai.types";

const SPEECH_LIMIT = 700;

/** TTS uchun matnni tozalaydi (markdown, jadval belgilari, ortiqcha bo‘shliq). */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/[`*_#>|]/g, " ")
    .replace(/[—–]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function limitSpeech(text: string, max = SPEECH_LIMIT): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return lastStop > max * 0.5 ? cut.slice(0, lastStop + 1) : `${cut.trim()}…`;
}

/**
 * Javobdan qisqa, tabiiy ovozli matn yasaydi.
 * Faqat muhim narsa: sarlavha, 2 ta asosiy satr, 2 ta fakt, keyingi qadam.
 */
export function buildSpeech(answer: AiAnswer): string {
  const parts: string[] = [];
  const title = cleanForSpeech(answer.title ?? "").replace(/\.$/, "");
  if (title) parts.push(title.endsWith(".") ? title : `${title}.`);

  const lines = [...(answer.summary ?? []), ...(answer.lines ?? [])]
    .map(cleanForSpeech)
    .filter(Boolean);
  const uniqueLines = lines.filter(
    (line, index) => lines.indexOf(line) === index && line !== title
  );
  for (const line of uniqueLines.slice(0, 2)) {
    parts.push(line.endsWith(".") ? line : `${line}.`);
  }

  const insights = (answer.insights ?? []).slice(0, 2);
  for (const insight of insights) {
    const value = cleanForSpeech(`${insight.label}: ${insight.value}`);
    if (value) parts.push(`${value}.`);
  }

  if (answer.denied?.length) {
    parts.push("Ba’zi amallar uchun ruxsat yetarli emas.");
  }

  if (answer.actions?.length) {
    parts.push("Amalni bajarish uchun tasdiqlang: ekrandagi tasdiqlash tugmasini bosing.");
  }

  if (answer.clarify?.options?.length) {
    parts.push(cleanForSpeech(answer.clarify.question));
    parts.push(
      `Variantlar: ${answer.clarify.options
        .slice(0, 3)
        .map((o) => o.label)
        .join(", ")}.`
    );
  } else if (answer.followUps?.length) {
    const labels = answer.followUps
      .filter((item) => item.kind !== "export")
      .slice(0, 2)
      .map((item) => item.label);
    if (labels.length) parts.push(`Yana so‘rash mumkin: ${labels.join(", ")}.`);
  }

  return limitSpeech(parts.join(" ").replace(/\s+/g, " ").trim());
}

/** Ruxsat cheklovi bo‘lsa — birinchi navbatda yordam varianti. */
function deniedFollowUp(): AiFollowUp {
  return {
    id: "follow-permissions",
    label: "Ruxsatlarimni ko‘rish",
    question: "Nima qila olasan?",
    kind: "clarify",
    icon: "shield"
  };
}

/**
 * Javobni to‘liq shaklga keltiradi: diagramma, faktlar, keyingi savollar,
 * aniqlashtirish va ovozli matn.
 */
export function enrichAnswer(input: {
  answer: AiAnswer;
  question?: string;
  voice?: AiVoiceMeta;
}): AiAnswer {
  const answer: AiAnswer = { ...input.answer };
  const groups = answer.groups ?? [];
  const hasRows = groups.some((group) => (group.rows?.length ?? 0) > 0);

  answer.charts = buildCharts(groups);
  answer.insights = buildInsights(groups);

  const hasExport = Boolean(answer.export) || Boolean(answer.actions?.length);
  let followUps = buildFollowUps({
    intent: answer.intent,
    question: input.question,
    groups,
    hasExport,
    voice: Boolean(input.voice)
  });
  if (answer.denied?.length) {
    followUps = [deniedFollowUp(), ...followUps.filter((item) => item.id !== "follow-permissions")];
  }
  answer.followUps = followUps;

  /* Tasdiqlash kartasi yoki ruxsat cheklovi bo‘lsa — aniqlashtirish taklif qilinmaydi. */
  if (!hasRows && !answer.actions?.length && !answer.denied?.length) {
    const clarify = buildClarify({
      missing: answer.clarify?.missing,
      intent: answer.intent,
      question: input.question
    });
    if (clarify) answer.clarify = clarify;
  } else if (answer.clarify && !answer.clarify.options?.length) {
    answer.clarify = undefined;
  }
  /* Aniqlashtirish kartasi bor bo‘lsa — keyingi savollar takrorlanmaydi. */
  if (answer.clarify) answer.followUps = [];

  if (input.voice) answer.voice = input.voice;
  answer.speech = buildSpeech(answer);
  return answer;
}
