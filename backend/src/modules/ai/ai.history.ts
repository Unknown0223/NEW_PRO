/**
 * AI Assistant — foydalanish tarixi (DB o‘qish).
 *
 * Har bir savol, preview, tasdiqlash va eksport `tenant_audit_events` ga
 * yoziladi (`entity_type = "ai_assistant"`). Yozuvlar akkauntga bog‘langan:
 * kim, qachon va nima qilgani ko‘rinadi.
 *
 * Filtrlar (Faza 1): amal turi, sana oralig‘i, matn bo‘yicha qidiruv.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { mapAiHistoryRows, type AiHistoryItem } from "./ai.history.map";
import { buildAiHistoryWhere, type AiHistoryFilters } from "./ai.history.filter.pure";

export { mapAiHistoryRows } from "./ai.history.map";
export type { AiHistoryAction, AiHistoryItem, AiHistoryRow } from "./ai.history.map";

export type { AiHistoryFilters } from "./ai.history.filter.pure";

const ROW_SELECT = {
  id: true,
  action: true,
  payload: true,
  actor_user_id: true,
  created_at: true,
  actor: { select: { login: true } }
} as const;

type RawRow = {
  id: number;
  action: string;
  payload: unknown;
  actor_user_id: number | null;
  created_at: Date;
  actor: { login: string } | null;
};

function toMapped(rows: RawRow[]): AiHistoryItem[] {
  return mapAiHistoryRows(
    rows.map((row) => ({
      id: row.id,
      action: row.action,
      payload: row.payload,
      actor_user_id: row.actor_user_id,
      actor_login: row.actor?.login ?? null,
      created_at: row.created_at.toISOString()
    }))
  );
}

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
  filters?: AiHistoryFilters;
}): Promise<{
  items: AiHistoryItem[];
  total: number;
  page: number;
  limit: number;
  /** Ro‘yxatdagi eng eski yozuv sanasi (sahifalash uchun). */
  oldestAt?: string;
}> {
  const page = Math.max(1, input.page ?? 1);
  const limit = Math.min(100, Math.max(1, input.limit ?? 30));
  const where = buildAiHistoryWhere(input.tenantId, input.actorUserId, input.filters ?? {}) as Prisma.TenantAuditEventWhereInput;
  const [total, rows] = await Promise.all([
    prisma.tenantAuditEvent.count({ where }),
    prisma.tenantAuditEvent.findMany({
      where,
      orderBy: { created_at: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: ROW_SELECT
    })
  ]);
  const items = toMapped(rows as RawRow[]);
  return {
    items,
    total,
    page,
    limit,
    ...(items.length ? { oldestAt: items[items.length - 1].createdAt } : {})
  };
}

/** Eksport uchun qatorlar (eng ko‘pi 5000 ta). */
export async function listAiHistoryForExport(input: {
  tenantId: number;
  actorUserId?: number;
  filters?: AiHistoryFilters;
  maxRows?: number;
}): Promise<{ items: AiHistoryItem[]; total: number; truncated: boolean }> {
  const maxRows = Math.min(5000, Math.max(1, input.maxRows ?? 5000));
  const where = buildAiHistoryWhere(input.tenantId, input.actorUserId, input.filters ?? {}) as Prisma.TenantAuditEventWhereInput;
  const [total, rows] = await Promise.all([
    prisma.tenantAuditEvent.count({ where }),
    prisma.tenantAuditEvent.findMany({
      where,
      orderBy: { created_at: "desc" },
      take: maxRows,
      select: ROW_SELECT
    })
  ]);
  return { items: toMapped(rows as RawRow[]), total, truncated: total > maxRows };
}
