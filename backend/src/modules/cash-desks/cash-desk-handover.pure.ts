export const CASH_HANDOVER_EXPENSE_TYPE = "cash_handover";

/** Topshirish summasi. Bo'sh yoki 0 — rasxod yozilmaydi. */
export function parseHandoverAmount(raw: number | null | undefined): number | null {
  if (raw == null) return null;
  if (!Number.isFinite(raw) || raw < 0) throw new Error("BAD_HANDOVER_AMOUNT");
  if (raw === 0) return null;
  return Math.round(raw * 100) / 100;
}
