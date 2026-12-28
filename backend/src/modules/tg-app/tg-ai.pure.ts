import type { AiAnswer } from "../ai/ai.types";
import { clip, esc } from "./tg-ui.pure";
import type { Lang } from "./tg-text";

export const TG_VOICE_MAX_SEC = 90;
export const TG_VOICE_MAX_BYTES = 8 * 1024 * 1024;
export const TG_ASK_MAX_CHARS = 1000;

export type TelegramVoiceFile = { fileId: string; mime: string; duration: number };

type VoiceLike = { file_id?: string; duration?: number; mime_type?: string };

export function telegramVoiceFile(msg: {
  voice?: VoiceLike;
  audio?: VoiceLike;
}): TelegramVoiceFile | null {
  const src = msg.voice ?? msg.audio;
  const fileId = src?.file_id?.trim();
  if (!fileId) return null;
  return {
    fileId,
    mime: (src?.mime_type || (msg.voice ? "audio/ogg" : "audio/mpeg")).slice(0, 80),
    duration: Number.isFinite(src?.duration) ? Number(src?.duration) : 0
  };
}

export function isStaffAskText(text: string): boolean {
  const q = text.trim();
  if (q.length < 2 || q.startsWith("/")) return false;
  return true;
}

export function clipAskQuestion(text: string): string {
  return text.trim().slice(0, TG_ASK_MAX_CHARS);
}

export function audioFilename(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("mpeg") || m.includes("mp3")) return "voice.mp3";
  if (m.includes("mp4") || m.includes("m4a") || m.includes("aac")) return "voice.m4a";
  if (m.includes("wav")) return "voice.wav";
  if (m.includes("webm")) return "voice.webm";
  return "voice.ogg";
}

export function audioEndpoint(baseUrl: string, kind: "transcriptions" | "speech"): string {
  return `${baseUrl.replace(/\/+$/, "")}/audio/${kind}`;
}

export function sttModelFor(baseUrl: string): string {
  const env = (process.env.ASSISTANT_STT_MODEL ?? "").trim();
  if (env) return env;
  const host = baseUrl.toLowerCase();
  if (host.includes("groq.com")) return "whisper-large-v3";
  return "whisper-1";
}

export function ttsModelFor(): string {
  return (process.env.ASSISTANT_TTS_MODEL ?? "").trim() || "tts-1";
}

export function ttsVoiceFor(): string {
  return (process.env.ASSISTANT_TTS_VOICE ?? "").trim() || "alloy";
}

function uniqueLines(answer: AiAnswer): string[] {
  const src = answer.summary.length ? answer.summary : answer.lines;
  const out: string[] = [];
  for (const line of src) {
    const t = line.trim();
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}

function writeOnlyText(lang: Lang): string {
  return lang === "ru"
    ? "В Telegram помощник только даёт отчёты. Действие подтвердите в веб-помощнике."
    : "Telegramda yordamchi faqat hisobot beradi. Amalni vebdagi AI yordamchida tasdiqlang.";
}

export function formatAiAnswerForTelegram(answer: AiAnswer, lang: Lang): string {
  if (answer.actions.length > 0) return writeOnlyText(lang);
  const parts: string[] = [];
  if (answer.title.trim()) parts.push(`<b>${esc(answer.title.trim())}</b>`);
  for (const line of uniqueLines(answer)) parts.push(esc(line));
  for (const group of answer.groups.slice(0, 3)) {
    if (group.title.trim()) parts.push(`<b>${esc(group.title.trim())}</b>`);
    if (group.summary.trim()) parts.push(esc(group.summary.trim()));
    for (const row of group.rows.slice(0, 8)) {
      parts.push(esc(row.filter(Boolean).join(" · ")));
    }
  }
  for (const d of answer.denied.slice(0, 4)) {
    if (d.reason.trim()) parts.push(esc(d.reason.trim()));
  }
  const text = parts.join("\n").trim();
  return clip(text || (lang === "ru" ? "Нет данных." : "Ma’lumot yo‘q."));
}

export function speakableAiAnswer(answer: AiAnswer): string {
  if (answer.actions.length > 0) return writeOnlyText("uz").replace(/<[^>]+>/g, "");
  const bits = [answer.title.trim(), ...uniqueLines(answer)];
  for (const group of answer.groups.slice(0, 3)) {
    if (group.summary.trim()) bits.push(group.summary.trim());
  }
  return bits.filter(Boolean).join(". ").replace(/\s+/g, " ").trim().slice(0, 400);
}

export function telegramWriteOnlyText(lang: Lang): string {
  return writeOnlyText(lang);
}

export function isAiAnswer(body: unknown): body is AiAnswer {
  if (!body || typeof body !== "object") return false;
  const o = body as Record<string, unknown>;
  return typeof o.title === "string" && Array.isArray(o.summary) && Array.isArray(o.actions);
}
