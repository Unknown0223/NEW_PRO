"use client";

/**
 * Suhbatlarni serverda saqlash (Faza 1.1).
 *
 * Har bir yozuv akkauntga bog‘langan: boshqa foydalanuvchi ko‘rmaydi.
 * Barcha funksiyalar xatoni yutadi — chat ishlashda davom etadi
 * (offline rejimda faqat lokal xotira).
 */
import { api } from "@/lib/api";
import type { AiAnswer, ChatMessage, Conversation } from "@/components/assistant/types";
import { conversationGroup, conversationTime, formatChatTime } from "@/components/assistant/types";

type ServerConversation = {
  id: number;
  title: string;
  messages: number;
  updatedAt: string;
};

type ServerMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  answer?: AiAnswer;
  createdAt: string;
};

export function toConversation(row: ServerConversation): Conversation {
  return {
    id: row.id,
    title: row.title,
    group: conversationGroup(row.updatedAt),
    time: conversationTime(row.updatedAt),
    messages: []
  };
}

export function toMessage(row: ServerMessage): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    text: row.text,
    time: formatChatTime(new Date(row.createdAt)),
    ...(row.answer ? { answer: row.answer } : {})
  };
}

/** Suhbatlar ro‘yxati (eng yangi birinchi). */
export async function fetchConversations(slug: string): Promise<Conversation[] | null> {
  try {
    const { data } = await api.get<{ items?: ServerConversation[] }>(`/api/${slug}/ai/conversations`);
    return (data.items ?? []).map(toConversation);
  } catch {
    return null;
  }
}

/** Bitta suhbat xabarlari. */
export async function fetchMessages(slug: string, id: number): Promise<ChatMessage[] | null> {
  try {
    const { data } = await api.get<{ messages?: ServerMessage[] }>(`/api/${slug}/ai/conversations/${id}`);
    return (data.messages ?? []).map(toMessage);
  } catch {
    return null;
  }
}

/** Yangi suhbat — server id qaytaradi (xato bo‘lsa `null`). */
export async function createConversation(slug: string, title: string): Promise<number | null> {
  try {
    const { data } = await api.post<{ conversation?: ServerConversation }>(
      `/api/${slug}/ai/conversations`,
      { title }
    );
    return data.conversation?.id ?? null;
  } catch {
    return null;
  }
}

/** Xabarni saqlash (user yoki assistant). */
export async function saveMessage(
  slug: string,
  conversationId: number,
  role: "user" | "assistant",
  text: string,
  answer?: AiAnswer
): Promise<void> {
  try {
    await api.post(`/api/${slug}/ai/conversations/${conversationId}/messages`, {
      role,
      text: text.slice(0, 2000),
      ...(answer ? { answer } : {})
    });
  } catch {
    /* Saqlanmasa ham chat davom etadi. */
  }
}

export async function removeConversation(slug: string, id: number): Promise<void> {
  if (id < 1) return;
  try {
    await api.delete(`/api/${slug}/ai/conversations/${id}`);
  } catch {
    /* jim */
  }
}

/** Javobdan saqlanadigan matn (suhbat tarixida ko‘rinadi). */
export function answerText(answer: AiAnswer): string {
  return [answer.title, ...answer.summary, ...answer.lines].filter(Boolean).join("\n").slice(0, 2000);
}
