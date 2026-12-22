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
  /** Eski → yangi o‘zgarishlar (tasdiqlash kartasi). */
  changes?: Array<{ field: string; from: string; to: string }>;
  /** Ikkinchi tasdiqlovchi kerak (yuqori ta’sirli amal). */
  requiresSecondApprover?: boolean;
  expiresAt: string;
};

export type AiExportLink = {
  format: "xlsx" | "csv";
  url: string;
  rows: number;
  truncated: boolean;
};

export type AiDenied = { tool: string; reason: string };

export type AiNluSource = "rules" | "local" | "llm" | "mixed";

export type AiAnswer = {
  title: string;
  intent: string;
  summary: string[];
  lines: string[];
  groups?: AiTableResult[];
  actions?: AiAction[];
  export?: AiExportLink;
  denied?: AiDenied[];
  meta?: {
    tools: string[];
    durationMs: number;
    period?: { from?: string; to?: string };
    truncated: boolean;
    nlu_source?: AiNluSource;
    rag_source?: "local" | "pgvector";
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
  tools: string[];
};

export function formatChatTime(date = new Date()) {
  return date.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}

export function shortTitle(question: string) {
  const clean = question.replace(/\s+/g, " ").trim();
  return clean.length > 38 ? `${clean.slice(0, 38)}…` : clean;
}

/** Serverdagi `updatedAt` dan suhbat guruhi (Bugun/Kecha/Oldingi). */
export function conversationGroup(iso: string, now = new Date()): ConversationGroup {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Oldingi";
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (diff <= 0) return "Bugun";
  if (diff === 1) return "Kecha";
  return "Oldingi";
}

/** Serverdagi `updatedAt` dan qisqa vaqt yorlig‘i. */
export function conversationTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const min = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (min < 1) return "Hozir";
  if (min < 60) return `${min} daq`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} soat`;
  return date.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}
