/**
 * AI Assistant — keyingi savollar va aniqlashtiruvchi variantlar (pure).
 *
 * Maqsad: foydalanuvchi «keyingi qadam nima?» deb o‘ylab qolmasin. Har bir
 * javob ostida 3–5 ta tayyor, bosiladigan savol bo‘ladi. Savol noaniq bo‘lsa
 * — variantli aniqlashtirish (clarify) qaytariladi.
 *
 * Katalog (intent → savollar) `ai.followups.catalog.ts` da.
 */
import type { AiClarify, AiFollowUp, AiTableResult } from "./ai.types";
import {
  BY_INTENT,
  FIELD_EXAMPLES,
  GENERAL,
  GENERAL_CLARIFY,
  SALES,
  type FollowUpDef
} from "./ai.followups.catalog";

function slug(value: string, index: number): string {
  return `${value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${index}`.slice(0, 48);
}

function toFollowUp(def: FollowUpDef, index: number): AiFollowUp {
  return {
    id: slug(def.label, index),
    label: def.label,
    question: def.question,
    kind: def.kind,
    icon: def.icon
  };
}

function defsForIntent(intent: string): FollowUpDef[] {
  if (BY_INTENT[intent]) return BY_INTENT[intent]!;
  const family = intent.split(".")[0] ?? "";
  if (intent.startsWith("sales.")) return SALES;
  if (BY_INTENT[family]) return BY_INTENT[family]!;
  if (intent.startsWith("write.")) return [];
  return GENERAL;
}

function dedupe(items: AiFollowUp[]): AiFollowUp[] {
  const seen = new Set<string>();
  const out: AiFollowUp[] = [];
  for (const item of items) {
    const key = item.question.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Javobdan keyingi savollarni yasaydi.
 *
 * @param input.intent   aniqlangan intent
 * @param input.question foydalanuvchi savoli (eksport varianti uchun)
 * @param input.groups   natija jadvallari
 * @param input.hasExport javobda eksport havolasi bormi
 * @param input.voice    ovozli rejim (kamroq variant)
 */
export function buildFollowUps(input: {
  intent: string;
  question?: string;
  groups?: AiTableResult[];
  hasExport?: boolean;
  voice?: boolean;
}): AiFollowUp[] {
  const defs = defsForIntent(input.intent ?? "");
  const limit = input.voice ? 3 : 5;
  const items: AiFollowUp[] = defs.map((def, index) => toFollowUp(def, index));
  const hasRows = Boolean(input.groups?.some((group) => (group.rows?.length ?? 0) > 0));
  const question = (input.question ?? "").trim();

  if (hasRows && !input.hasExport && question && !/excel|csv|xlsx|fayl/i.test(question)) {
    items.unshift({
      id: "follow-export",
      label: "Excelga chiqarish",
      question: `${question} Excelda`,
      kind: "export",
      icon: "file"
    });
  }
  return dedupe(items).slice(0, limit);
}

/**
 * Savol noaniq bo‘lsa — variantli aniqlashtirish.
 * `missing` bo‘sh bo‘lsa, umumiy bo‘limlar taklif qilinadi.
 */
export function buildClarify(input: {
  missing?: string[];
  intent?: string;
  question?: string;
}): AiClarify | undefined {
  const missing = (input.missing ?? []).filter(Boolean);
  const question = (input.question ?? "").trim();

  if (missing.length) {
    const options: AiFollowUp[] = [];
    for (const field of missing.slice(0, 3)) {
      const example = FIELD_EXAMPLES[field.toLowerCase()];
      if (!example) continue;
      options.push(
        toFollowUp(
          {
            label: `Masalan: ${field}`,
            question: question ? `${question} — ${example}` : example,
            kind: "clarify",
            icon: "sparkles"
          },
          options.length
        )
      );
    }
    const fallback = options.length
      ? options
      : GENERAL_CLARIFY.map((def, index) => toFollowUp(def, index));
    return {
      question: `Aniqlashtirish kerak: ${missing.join(", ")}`,
      options: fallback,
      missing
    };
  }

  if (input.intent === "help.capabilities" || !input.intent) {
    return undefined;
  }

  return {
    question: "Savolni aniqlashtirasizmi? Quyidagi yo‘nalishlardan birini tanlang.",
    options: GENERAL_CLARIFY.map((def, index) => toFollowUp(def, index))
  };
}
