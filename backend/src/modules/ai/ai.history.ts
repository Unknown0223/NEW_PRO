/**
 * AI Assistant — foydalanish tarixi (DB o‘qish).
 *
 * Har bir savol, preview, tasdiqlash va eksport `tenant_audit_events` ga
 * yoziladi (`entity_type = "ai_assistant"`). Yozuvlar akkauntga bog‘langan:
 * kim, qachon va nima qilgani ko‘rinadi.
 */
import { listTenantAuditEvents } from "../audit-events/audit-events.service";
import { mapAiHistoryRows, type AiHistoryItem } from "./ai.history.map";

export { mapAiHistoryRows } from "./ai.history.map";
export type { AiHistoryAction, AiHistoryItem, AiHistoryRow } from "./ai.history.map";

/**
 * Foydalanuvchi tarixini o‘qiydi.
 *
 * @param actorUserId  berilsa — faqat shu foydalanuvchi yozuvlari
 *                     (oddiy foydalanuvchi o‘zgalarnikini ko‘rmaydi).
 */
export async function listAiHistory(input: {
  tenantId: number;
  actorUserId?: number;
  page?: number;
  limit?: number;
}): Promise<{ items: AiHistoryItem[]; total: number; page: number; limit: number }> {
  const page = Math.max(1, input.page ?? 1);
  const limit = Math.min(100, Math.max(1, input.limit ?? 30));
  const result = await listTenantAuditEvents(input.tenantId, {
    entity_type: "ai_assistant",
    actor_user_id: input.actorUserId,
    page,
    limit
  });
  return {
    items: mapAiHistoryRows(result.data),
    total: result.total,
    page,
    limit
  };
}
