/**
 * AI suhbatlarini saqlash (prisma).
 *
 * Har bir yozuv o‘z foydalanuvchisiniki (`user_id`) — boshqa hech kim
 * ko‘rmaydi. O‘chirish soft: `deleted_at` qo‘yiladi, yozuv auditda qoladi.
 */
import { prisma } from "../../config/database";
import {
  LIST_LIMIT,
  MAX_MESSAGES,
  conversationTitle,
  mapConversation,
  mapMessage,
  type ConversationDto,
  type MessageDto,
  type MessageRow
} from "./ai.conversations.pure";

export async function listConversations(
  tenantId: number,
  userId: number,
  limit = LIST_LIMIT
): Promise<ConversationDto[]> {
  const rows = await prisma.aiConversation.findMany({
    where: { tenant_id: tenantId, user_id: userId, deleted_at: null },
    orderBy: { updated_at: "desc" },
    take: Math.min(Math.max(1, limit), 100),
    select: {
      id: true,
      title: true,
      created_at: true,
      updated_at: true,
      _count: { select: { messages: true } }
    }
  });
  return rows.map(mapConversation);
}

export async function createConversation(
  tenantId: number,
  userId: number,
  title?: string
): Promise<ConversationDto> {
  const row = await prisma.aiConversation.create({
    data: { tenant_id: tenantId, user_id: userId, title: conversationTitle(title ?? "") },
    select: { id: true, title: true, created_at: true, updated_at: true }
  });
  return mapConversation({ ...row, _count: { messages: 0 } });
}

export async function getConversation(
  tenantId: number,
  userId: number,
  id: number
): Promise<{ conversation: ConversationDto; messages: MessageDto[] } | null> {
  const row = await prisma.aiConversation.findFirst({
    where: { id, tenant_id: tenantId, user_id: userId, deleted_at: null },
    select: {
      id: true,
      title: true,
      created_at: true,
      updated_at: true,
      messages: { orderBy: { created_at: "asc" }, take: MAX_MESSAGES }
    }
  });
  if (!row) return null;
  return {
    conversation: mapConversation({ ...row, _count: { messages: row.messages.length } }),
    messages: row.messages.map((m) => mapMessage(m as MessageRow))
  };
}

export async function appendMessage(
  tenantId: number,
  userId: number,
  conversationId: number,
  input: { role: "user" | "assistant"; text: string; answer?: unknown }
): Promise<{ message: MessageDto; conversation: ConversationDto } | null> {
  const conversation = await prisma.aiConversation.findFirst({
    where: { id: conversationId, tenant_id: tenantId, user_id: userId, deleted_at: null },
    select: { id: true, title: true, created_at: true, _count: { select: { messages: true } } }
  });
  if (!conversation) return null;
  if (conversation._count.messages >= MAX_MESSAGES) return null;

  const [message] = await prisma.$transaction([
    prisma.aiMessage.create({
      data: {
        conversation_id: conversationId,
        role: input.role,
        text: input.text,
        ...(input.answer ? { answer_json: input.answer as object } : {})
      }
    }),
    prisma.aiConversation.update({
      where: { id: conversationId },
      data: {
        updated_at: new Date(),
        /* Birinchi savol — suhbat nomi shundan. */
        ...(conversation._count.messages === 0 && input.role === "user"
          ? { title: conversationTitle(input.text, conversation.title) }
          : {})
      }
    })
  ]);

  const fresh = await prisma.aiConversation.findUniqueOrThrow({
    where: { id: conversationId },
    select: {
      id: true,
      title: true,
      created_at: true,
      updated_at: true,
      _count: { select: { messages: true } }
    }
  });
  return {
    message: mapMessage(message as MessageRow),
    conversation: mapConversation(fresh)
  };
}

export async function deleteConversation(
  tenantId: number,
  userId: number,
  id: number
): Promise<boolean> {
  const { count } = await prisma.aiConversation.updateMany({
    where: { id, tenant_id: tenantId, user_id: userId, deleted_at: null },
    data: { deleted_at: new Date() }
  });
  return count > 0;
}
