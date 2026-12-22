/**
 * Kvota oshirish so‘rovlari — sof mantiq (prisma’siz).
 *
 * Qoidalar:
 *  - so‘ralgan chegara joriy chegaradan katta bo‘lishi kerak;
 *  - yuqori chegara `LIMIT_MAX` (100 000) dan oshmaydi;
 *  - bir vaqtda faqat bitta `pending` so‘rov (takror yuborilmaydi);
 *  - tasdiqlanganda yangi chegara 30 kunga amal qiladi.
 */
import { LIMIT_MAX, LIMIT_MIN, type AiUsageKind } from "./ai.limits";

export type QuotaRequestStatus = "pending" | "approved" | "rejected";

export type QuotaRequestDto = {
  id: number;
  kind: AiUsageKind;
  currentLimit: number;
  requestedLimit: number;
  note?: string;
  status: QuotaRequestStatus;
  user?: { id: number; login: string | null };
  decidedBy?: number | null;
  decidedAt?: string | null;
  createdAt: string;
};

export const REQUEST_TTL_DAYS = 30;
export const KIND_LABELS: Record<AiUsageKind, string> = {
  ask: "Savollar",
  write: "Tasdiqlangan amallar",
  voice: "Ovozli buyruqlar",
  export: "Eksportlar"
};

/** So‘rovni tekshirish: xato matni yoki `null`. */
export function validateQuotaRequest(input: {
  kind: string;
  requestedLimit: unknown;
  currentLimit: number;
}): string | null {
  if (!(input.kind in KIND_LABELS)) return "Chegara turi noto‘g‘ri";
  const value = Number(input.requestedLimit);
  if (!Number.isFinite(value)) return "Yangi chegara — son bo‘lishi kerak";
  if (value <= input.currentLimit) {
    return `Yangi chegara hozirgidan katta bo‘lishi kerak (hozir ${input.currentLimit})`;
  }
  if (value > LIMIT_MAX) return `Eng yuqori chegara — ${LIMIT_MAX}`;
  if (value < LIMIT_MIN) return `Eng past chegara — ${LIMIT_MIN}`;
  return null;
}

/** So‘rov uchun tugash sanasi (tasdiqlanganda). */
export function requestExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + REQUEST_TTL_DAYS * 86_400_000);
}

/** Holat yorlig‘i (UI). */
export function statusLabel(status: string): string {
  if (status === "approved") return "Tasdiqlandi";
  if (status === "rejected") return "Rad etildi";
  return "Kutilmoqda";
}

/** Qatorlarni API shakliga keltirish. */
export function mapQuotaRequest(row: {
  id: number;
  kind: string;
  current_limit: number;
  requested_limit: number;
  note: string | null;
  status: string;
  decided_by: number | null;
  decided_at: Date | null;
  created_at: Date;
  user?: { id: number; login: string | null } | null;
}): QuotaRequestDto {
  const kind = (row.kind in KIND_LABELS ? row.kind : "ask") as AiUsageKind;
  return {
    id: row.id,
    kind,
    currentLimit: row.current_limit,
    requestedLimit: row.requested_limit,
    ...(row.note ? { note: row.note } : {}),
    status: (row.status === "approved" || row.status === "rejected" ? row.status : "pending") as QuotaRequestStatus,
    ...(row.user ? { user: { id: row.user.id, login: row.user.login } } : {}),
    decidedBy: row.decided_by,
    decidedAt: row.decided_at ? row.decided_at.toISOString() : null,
    createdAt: row.created_at.toISOString()
  };
}

/** So‘rov matni: «Aziz: Savollar 300 → 600 (kutilmoqda)». */
export function requestSummary(request: QuotaRequestDto): string {
  const who = request.user?.login ?? "xodim";
  return `${who}: ${KIND_LABELS[request.kind]} ${request.currentLimit} → ${request.requestedLimit} (${statusLabel(
    request.status
  ).toLowerCase()})`;
}
