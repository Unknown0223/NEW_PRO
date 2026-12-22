/**
 * AI suhbatlari — sof yordamchilar (prisma’siz).
 *
 * Suhbat nomi savoldan olinadi, xabarlar guruhlanadi va API shakli shu yerda
 * yasaladi. Testlarda to‘g‘ridan-to‘g‘ri chaqiriladi.
 */

export type AiMessageRole = "user" | "assistant";

export type ConversationRow = {
  id: number;
  title: string;
  created_at: Date;
  updated_at: Date;
  _count?: { messages: number } | number;
};

export type MessageRow = {
  id: number;
  role: string;
  text: string;
  answer_json?: unknown;
  created_at: Date;
};

export type ConversationDto = {
  id: number;
  title: string;
  messages: number;
  updatedAt: string;
};

export type MessageDto = {
  id: number;
  role: AiMessageRole;
  text: string;
  answer?: unknown;
  createdAt: string;
};

/** Bitta suhbatdagi maksimal xabar soni. */
export const MAX_MESSAGES = 400;
/** Bitta savol matni chegarasi. */
export const MAX_TEXT = 2000;
/** Ro‘yxatda ko‘rsatiladigan suhbatlar soni. */
export const LIST_LIMIT = 40;

/** Savoldan suhbat nomi: birinchi jumla, 60 belgi. */
export function conversationTitle(question: string, fallback = "Yangi suhbat"): string {
  const clean = String(question ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return fallback;
  const first = clean.split(/[.?!\n]/)[0]?.trim() || clean;
  const short = first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

export function isRole(value: unknown): value is AiMessageRole {
  return value === "user" || value === "assistant";
}

/** Xabar matni to‘g‘rimi? Xato bo‘lsa matn, aks holda `null`. */
export function validateText(text: unknown): string | null {
  const value = typeof text === "string" ? text.trim() : "";
  if (!value) return "Xabar matni bo‘sh";
  if (value.length > MAX_TEXT) return `Xabar juda uzun (${MAX_TEXT} belgidan oshmasin)`;
  return null;
}

function countOf(row: ConversationRow): number {
  const count = row._count;
  if (typeof count === "number") return count;
  return count?.messages ?? 0;
}

export function mapConversation(row: ConversationRow): ConversationDto {
  return {
    id: row.id,
    title: row.title,
    messages: countOf(row),
    updatedAt: row.updated_at.toISOString()
  };
}

export function mapMessage(row: MessageRow): MessageDto {
  return {
    id: row.id,
    role: isRole(row.role) ? row.role : "assistant",
    text: row.text,
    ...(row.answer_json ? { answer: row.answer_json } : {}),
    createdAt: row.created_at.toISOString()
  };
}

/** Suhbatni vaqt guruhi: «Bugun», «Kecha», «Oxirgi 7 kun», «Oldingi». */
export function groupOf(
  iso: string,
  now: Date = new Date()
): "Bugun" | "Kecha" | "Oxirgi 7 kun" | "Oldingi" {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Oldingi";
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = startOfDay(now);
  const day = startOfDay(date);
  const diff = Math.round((today - day) / 86_400_000);
  if (diff <= 0) return "Bugun";
  if (diff === 1) return "Kecha";
  if (diff < 7) return "Oxirgi 7 kun";
  return "Oldingi";
}

/** Suhbat oxirgi marta qachon yangilangan (UI uchun qisqa matn). */
export function timeLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diffMin = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (diffMin < 1) return "hozir";
  if (diffMin < 60) return `${diffMin} daq`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `${hours} soat`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} kun`;
  return date.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit" });
}
