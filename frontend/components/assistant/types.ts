export type AiTableResult = {
  title: string;
  summary: string;
  columns: string[];
  rows: string[][];
  truncated?: boolean;
};

export type AiAction = {
  kind: "confirm";
  tool: string;
  token: string;
  title: string;
  summary: string;
  columns: string[];
  rows: string[][];
  expiresAt: string;
};

export type AiExportLink = {
  format: "xlsx" | "csv";
  url: string;
  rows: number;
  truncated: boolean;
};

export type AiDenied = { tool: string; reason: string };

export type AiChartKind = "bar" | "line" | "area" | "pie" | "donut";

export type AiChartSeries = { name: string; values: number[] };

/** Backend yasagan diagramma spetsifikatsiyasi (chizish frontendda). */
export type AiChart = {
  id: string;
  kind: AiChartKind;
  title: string;
  subtitle?: string;
  labels: string[];
  series: AiChartSeries[];
  format: "money" | "number";
};

export type AiInsightTone = "good" | "bad" | "warn" | "neutral";

export type AiInsight = {
  label: string;
  value: string;
  hint?: string;
  tone: AiInsightTone;
};

export type AiFollowUpKind = "drilldown" | "export" | "action" | "clarify";

export type AiFollowUp = {
  id: string;
  label: string;
  question: string;
  kind: AiFollowUpKind;
  icon?: string;
};

export type AiClarify = {
  question: string;
  options: AiFollowUp[];
  missing?: string[];
};

export type AiVoiceMeta = {
  transcript: string;
  normalized: string;
  wakeWord?: string;
  lang?: string;
  langCode?: "uz" | "ru" | "en";
};

/** Javobdan sahifaga havola (masalan «Vazifalar», «Dostup»). */
export type AiAnswerLink = {
  label: string;
  href: string;
  hint?: string;
};

export type AiAnswer = {
  title: string;
  intent: string;
  summary: string[];
  lines: string[];
  groups?: AiTableResult[];
  actions?: AiAction[];
  export?: AiExportLink;
  denied?: AiDenied[];
  charts?: AiChart[];
  insights?: AiInsight[];
  followUps?: AiFollowUp[];
  clarify?: AiClarify;
  speech?: string;
  voice?: AiVoiceMeta;
  /** Javob tili — TTS shu tilda o‘qiydi. */
  lang?: "uz" | "ru" | "en";
  /** Javobga bog‘langan sahifa havolalari. */
  links?: AiAnswerLink[];
  meta?: {
    tools: string[];
    durationMs: number;
    period?: { from?: string; to?: string };
    truncated: boolean;
  };
};

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  time: string;
  answer?: AiAnswer;
  system?: boolean;
};

export type ConversationGroup = "Bugun" | "Kecha" | "Oldingi";

export type Conversation = {
  id: number;
  title: string;
  group: ConversationGroup;
  time: string;
  messages: ChatMessage[];
};

export type QuickPrompt = {
  text: string;
  short: string;
  group: string;
  icon: string;
};

export function formatChatTime(date = new Date()) {
  return date.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}

export function shortTitle(question: string) {
  const clean = question.replace(/\s+/g, " ").trim();
  return clean.length > 38 ? `${clean.slice(0, 38)}…` : clean;
}

/* ── Boshqaruv (governance): kunlik chegaralar va foydalanish tarixi ───── */

export type AiUsageKind = "ask" | "write" | "voice" | "export";

/** Kunlik chegaralar (rolga qarab). */
export type AiLimits = Record<AiUsageKind, number>;

/** Bitta tur uchun sarf holati. */
export type AiQuotaState = {
  kind: AiUsageKind;
  limit: number;
  used: number;
  remaining: number;
  /** Mahalliy yarim tunga qadar soniya. */
  resetIn: number;
  allowed: boolean;
};

/** `GET /api/:slug/ai/capabilities` dan keladigan `limits` + `usage`. */
export type AiUsage = {
  limits: AiLimits;
  usage: Record<AiUsageKind, AiQuotaState> | null;
};

/** Tarix elementi — kim, qachon, nima qildi. */
export type AiHistoryItem = {
  id: number;
  action: "ask" | "preview" | "confirm" | "export" | "denied" | "other";
  label: string;
  status?: string;
  intent?: string;
  tools: string[];
  question?: string;
  rows?: number;
  voice: boolean;
  actor: { id: number | null; login: string | null };
  createdAt: string;
};

export type AiHistoryResponse = {
  items: AiHistoryItem[];
  total: number;
  page: number;
  limit: number;
  /** `mine` — faqat o‘z amallari; `all` — jamoa (admin). */
  scope: "mine" | "all";
  canSeeAll: boolean;
};

/** Sarf o‘zgarganda rail’ni yangilash uchun event nomi. */
export const AI_USAGE_EVENT = "ai:usage-changed";

export function notifyUsageChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AI_USAGE_EVENT));
  }
}

export const USAGE_LABELS: Record<AiUsageKind, string> = {
  ask: "Savol",
  write: "Tasdiqlangan amal",
  voice: "Ovozli buyruq",
  export: "Eksport"
};
