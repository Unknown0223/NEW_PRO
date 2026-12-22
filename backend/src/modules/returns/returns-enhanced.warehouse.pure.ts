/**
 * Qaytarish ombori: aniq id → manba zakaz → agent return → agent/mijoz ombori →
 * dedicated return → birinchi faol (oxirgi chora).
 * Po zakaz: manba zakaz ombori Fargona agent-return dan oldin.
 * Global «birinchi ombor» (ko‘pincha Fargona id=1) Xorazm buyurtmasiga yopishmasin.
 */

export type ReturnWarehouseHints = {
  explicitWarehouseId?: number | null;
  agentReturnWarehouseId?: number | null;
  sourceOrderWarehouseId?: number | null;
  agentWarehouseId?: number | null;
  clientWarehouseId?: number | null;
  dedicatedReturnWarehouseId?: number | null;
  fallbackFirstActiveWarehouseId?: number | null;
};

function positiveId(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

/** Qaytarish hujjati uchun ombor id (yo‘q bo‘lsa null). */
export function resolveReturnWarehouseId(hints: ReturnWarehouseHints): number | null {
  return (
    positiveId(hints.explicitWarehouseId) ??
    positiveId(hints.sourceOrderWarehouseId) ??
    positiveId(hints.agentReturnWarehouseId) ??
    positiveId(hints.agentWarehouseId) ??
    positiveId(hints.clientWarehouseId) ??
    positiveId(hints.dedicatedReturnWarehouseId) ??
    positiveId(hints.fallbackFirstActiveWarehouseId)
  );
}
