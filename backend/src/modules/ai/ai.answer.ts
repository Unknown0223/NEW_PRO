/** AI Assistant — tool run → foydalanuvchi javobi (AiAnswer shaklda). */
import { AI_CONFIG } from "./ai.config";
import { genericTable, chartsFromTable, statsFromTable } from "./ai.format";
import type { CapabilityItem } from "./ai.registry";
import { AI_EXAMPLES, getTool } from "./ai.registry";
import type { AiActor, AiAnswer, AiChart, AiClarify, AiParams, AiToolRun } from "./ai.types";

export type AnswerFromRunInput = {
  actor: AiActor;
  toolId: string;
  run: AiToolRun;
  intent: string;
  slots: Record<string, unknown>;
  /** Chat preview limti; eksport uchun kattaroq beriladi. */
  maxRows?: number;
};

const STATUS_OPTIONS = [
  { label: "Tasdiqlangan", value: "status:tasdiqlangan" },
  { label: "Bekor qilingan", value: "status:bekor qilingan" },
  { label: "Yuborilgan", value: "status:yuborilgan" },
  { label: "Bajarilgan", value: "status:bajarilgan" }
];
const PERIOD_OPTIONS = [
  { label: "Bugun", value: "Bugun" },
  { label: "Shu hafta", value: "Shu hafta" },
  { label: "Shu oy", value: "Shu oy" },
  { label: "Oxirgi 30 kun", value: "Oxirgi 30 kun" }
];
const STAFF_OPTIONS = [
  { label: "Sotuvchilar", value: "Sotuvchilar" },
  { label: "Omborchi", value: "Omborchi" },
  { label: "Barcha xodimlar", value: "Xodimlar" }
];
const PRICE_OPTIONS = [
  { label: "Chakana", value: "Chakana narx" },
  { label: "Ulgurji", value: "Ulgurji narx" },
  { label: "Tannarx", value: "Tannarx" }
];

/**
 * Aniqlashtirish uchun tayyor variantlar: savol matni + bir bosishda
 * yuboriladigan qiymatlar. `missing` va intentga qarab tanlanadi.
 */
export function clarifyFor(input: { intent: string; missing: string[] }): AiClarify | undefined {
  const missing = input.missing.map((m) => m.toLowerCase());
  const has = (...keys: string[]) => keys.some((k) => missing.some((m) => m.includes(k)));
  const options = has("holat", "status")
    ? STATUS_OPTIONS
    : has("sana", "davr", "period", "yil", "oy")
      ? PERIOD_OPTIONS
      : has("xodim", "kimga", "kimni")
        ? STAFF_OPTIONS
        : has("narx", "turi")
          ? PRICE_OPTIONS
          : input.intent === "help.capabilities" || !missing.length
            ? AI_EXAMPLES.slice(0, 5).map((e) => ({ label: e.question, value: e.question }))
            : undefined;
  if (!options) return undefined;
  const question = missing.length
    ? `Qaysi ${missing.join(", ").replace(/,$/, "")} ni nazarda tutdingiz? Variant tanlang yoki yozing.`
    : input.intent === "help.capabilities"
      ? "Qanday savol bermoqchisiz? Namunadan birini tanlang."
      : "Savolingizni to‘liqroq yozing — masalan, bir variantni tanlang.";
  return { question, options };
}

/** Bo‘sh plan / salom / noma’lum savol — soxta 404 o‘rniga yordam. */
export function answerForEmptyPlan(input: {
  intent: string;
  missing: string[];
  capabilities: CapabilityItem[];
  durationMs: number;
}): AiAnswer {
  const allowed = input.capabilities.filter((c) => c.allowed);
  const examples = AI_EXAMPLES.slice(0, 5).map((e) => e.question);
  const isHelp = input.intent === "help.capabilities";
  const title = isHelp ? "Salom! Men SALEC AI yordamchisiman" : "Aniqlashtirish kerak";
  const lead = isHelp
    ? "Savdo, moliya, ombor, mijozlar va boshqa bo‘limlar bo‘yicha savol bering."
    : input.missing[0] ?? "Savol mavzusini aniqlashtiring (savdo, qarz, mijoz, xodim…).";
  const summary = [lead, examples.length ? `Masalan: ${examples.slice(0, 3).join(" · ")}` : ""].filter(
    Boolean
  );
  return {
    title,
    intent: input.intent,
    summary,
    lines: summary,
    groups: [
      {
        title: "Imkoniyatlar",
        summary: `${allowed.length} ta ruxsat berilgan amal`,
        columns: ["Bo‘lim", "Amal"],
        rows: allowed.slice(0, 24).map((c) => [c.domain, c.title])
      }
    ],
    actions: [],
    denied: [],
    clarify: clarifyFor({ intent: input.intent, missing: input.missing }),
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
    stats?: Array<[string, string]>;
    truncated?: boolean;
  }>;
  charts?: AiChart[];
  truncated?: boolean;
} {
  const { run, toolId, slots } = input;
  if (run.status === "denied") {
    return { title: "Ruxsat yo‘q", lines: [run.message ?? "Ushbu buyruqni bajarishga ruxsat yo‘q"] };
  }
  if (run.status === "error") {
    return {
      title: "Xatolik",
      lines: [run.message ?? "Buyruq bajarishda xatolik yuz berdi", `Sarflangan vaqt: ${run.durationMs} ms`]
    };
  }
  const payload = run.payload ?? {};
  const maxRows = Math.max(1, input.maxRows ?? AI_CONFIG.chatPreviewRows);
  const tool = getTool(toolId);
  const formatted = tool?.format
    ? tool.format(payload, slots as AiParams)
    : genericTable(payload, {
        title: slotTitle(toolId) ?? tool?.title ?? "Natija",
        source: toolId,
        maxRows
      });
  const truncated = Boolean(formatted.truncated) || formatted.rows.length > maxRows;
  const table = {
    ...formatted,
    rows: formatted.rows.slice(0, maxRows),
    truncated
  };
  const stats = statsFromTable(table);
  const chart = chartsFromTable({ title: table.title, columns: table.columns, rows: table.rows });
  const lines = table.summary ? [table.summary] : [];
  if (truncated && !/excel|xlsx|batafsil|preview/i.test(table.summary ?? "")) {
    lines.push(`Chatda ${maxRows} qator ko‘rsatildi — to‘liq jadval Excelda.`);
  }
  return { title: table.title, groups: [{ ...table, stats }], lines, charts: chart ? [chart] : undefined, truncated };
}

function slotTitle(toolId: string): string | undefined {
  const labels: Record<string, string> = {
    "sales.summary": "Savdo yig‘indisi",
    "sales.trend": "Savdo trendi",
    "sales.by_agent": "Bo‘yicha agentlar",
    "sales.by_product": "Bo‘yicha mahsulotlar",
    "sales.by_client": "Bo‘yicha mijozlar",
    "finance.receivables": "Qarzdorliklar",
    "finance.expenses": "Rasxodlar",
    "orders.list": "Buyurtmalar",
    "payments.list": "To‘lovlar",
    "clients.list": "Mijozlar",
    "products.list": "Mahsulotlar",
    "stock.balances": "Ombor qoldig‘lari",
    "staff.list": "Xodimlar",
    "tasks.list": "Vazifalar",
    "payroll.list": "Ish haqlari"
  };
  return labels[toolId];
}
