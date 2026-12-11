/**
 * Blok ↔ dastavchik: yuklarga `warehouse_block_id` ni qanday tanlash.
 * Bitta aktiv blok + bitta dastavchik → avtomatik; aks holda null / prev.
 */

export type ResolveNextWarehouseBlockIdInput = {
  prevBlockId: number | null;
  warehouseId: number | null;
  expeditorUserId: number | null;
  warehouseChanged: boolean;
  expeditorChanged: boolean;
  hasExplicitBlockPatch: boolean;
  explicitBlockId: number | null;
  /** Shu ombor + shu dastavchik uchun topilgan aktiv blok id lari (0..n). */
  matchingBlockIds: number[];
};

/**
 * Meta/create da keyingi `warehouse_block_id`.
 * Explicit patch g‘olib; aks holda ombor/dastavchik o‘zgarsa yoki blok bo‘sh bo‘lsa — yagona match.
 */
export function resolveNextWarehouseBlockId(
  input: ResolveNextWarehouseBlockIdInput
): number | null {
  if (input.hasExplicitBlockPatch) {
    return input.explicitBlockId;
  }

  if (input.warehouseId == null || input.warehouseId < 1) {
    return null;
  }

  if (input.expeditorUserId == null || input.expeditorUserId < 1) {
    if (input.warehouseChanged || input.expeditorChanged) return null;
    return input.prevBlockId;
  }

  const needsAuto =
    input.warehouseChanged || input.expeditorChanged || input.prevBlockId == null;
  if (!needsAuto) {
    return input.prevBlockId;
  }

  const uniq = [...new Set(input.matchingBlockIds.filter((id) => id > 0))];
  if (uniq.length === 1) return uniq[0]!;
  return null;
}

/** Blok yangilanganda qaysi ochiq yuklarga blok yopishtirish mumkin (faqat ORDER_STATUSES). */
export const WAREHOUSE_BLOCK_GATHER_STATUSES = [
  "new",
  "confirmed",
  "picking",
  "delivering"
] as const;

export type WarehouseBlockGatherStatus = (typeof WAREHOUSE_BLOCK_GATHER_STATUSES)[number];
