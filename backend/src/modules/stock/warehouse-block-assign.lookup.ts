import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import {
  resolveNextWarehouseBlockId,
  WAREHOUSE_BLOCK_GATHER_STATUSES
} from "./warehouse-block-assign.pure";

type Tx = Prisma.TransactionClient;

/** Ombor + dastavchik uchun aktiv blok id lari (faqat bitta dastavchikli bloklar). */
export async function listMatchingWarehouseBlockIds(
  tenantId: number,
  warehouseId: number | null,
  expeditorUserId: number | null,
  tx: Tx | typeof prisma = prisma
): Promise<number[]> {
  if (warehouseId == null || warehouseId < 1) return [];
  if (expeditorUserId == null || expeditorUserId < 1) return [];
  const rows = await tx.warehouseBlock.findMany({
    where: {
      tenant_id: tenantId,
      warehouse_id: warehouseId,
      is_active: true,
      expeditors: { some: { user_id: expeditorUserId } }
    },
    select: {
      id: true,
      expeditors: { select: { user_id: true } }
    }
  });
  return rows
    .filter((r) => r.expeditors.length === 1 && r.expeditors[0]!.user_id === expeditorUserId)
    .map((r) => r.id);
}

export async function resolveAutoWarehouseBlockId(input: {
  tenantId: number;
  prevBlockId: number | null;
  warehouseId: number | null;
  expeditorUserId: number | null;
  warehouseChanged: boolean;
  expeditorChanged: boolean;
  hasExplicitBlockPatch: boolean;
  explicitBlockId: number | null;
  tx?: Tx | typeof prisma;
}): Promise<number | null> {
  const needsLookup =
    input.hasExplicitBlockPatch === false &&
    input.warehouseId != null &&
    input.expeditorUserId != null &&
    (input.warehouseChanged || input.expeditorChanged || input.prevBlockId == null);

  const matchingBlockIds = needsLookup
    ? await listMatchingWarehouseBlockIds(
        input.tenantId,
        input.warehouseId,
        input.expeditorUserId,
        input.tx ?? prisma
      )
    : [];

  return resolveNextWarehouseBlockId({
    prevBlockId: input.prevBlockId,
    warehouseId: input.warehouseId,
    expeditorUserId: input.expeditorUserId,
    warehouseChanged: input.warehouseChanged,
    expeditorChanged: input.expeditorChanged,
    hasExplicitBlockPatch: input.hasExplicitBlockPatch,
    explicitBlockId: input.explicitBlockId,
    matchingBlockIds
  });
}

/**
 * Blokda dastavchik belgilandi — shu ombor+dastavchikdagi ochiq yuklarga blok yopishtirish.
 */
export async function gatherOrdersOntoWarehouseBlock(input: {
  tenantId: number;
  blockId: number;
  warehouseId: number;
  expeditorUserId: number;
  isActive: boolean;
}): Promise<number> {
  if (!input.isActive) return 0;
  if (input.expeditorUserId < 1) return 0;
  const result = await prisma.order.updateMany({
    where: {
      tenant_id: input.tenantId,
      warehouse_id: input.warehouseId,
      expeditor_user_id: input.expeditorUserId,
      warehouse_block_id: null,
      status: { in: [...WAREHOUSE_BLOCK_GATHER_STATUSES] }
    },
    data: { warehouse_block_id: input.blockId }
  });
  return result.count;
}
