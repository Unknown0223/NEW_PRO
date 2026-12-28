import type { Prisma } from "@prisma/client";
import { uniquePositiveIds } from "./access-staff-scope";

/**
 * Рабочие места: eng kichik chegara.
 * — hodimlar biriktirilgan → faqat shu hodimlar joylashgan slotlar
 * — faqat geo (filial/ombor) → shu geo dagi slotlar
 * — hodim + geo → kesishma (begona filialdagi «bo‘sh» slotlar ochilmasin)
 * — hech narsa → []
 */
export function buildWorkSlotScopeWhere(input: {
  boundStaffIds: number[];
  branchCodes: string[];
  warehouseIds: number[];
}): Prisma.WorkSlotWhereInput {
  const staff = uniquePositiveIds(input.boundStaffIds);
  const warehouses = uniquePositiveIds(input.warehouseIds);
  const branches = [
    ...new Set(input.branchCodes.map((c) => c.trim()).filter((c) => c.length > 0))
  ];

  const staffWhere: Prisma.WorkSlotWhereInput | null =
    staff.length > 0
      ? { user_links: { some: { ended_at: null, user_id: { in: staff } } } }
      : null;

  const geoOr: Prisma.WorkSlotWhereInput[] = [];
  if (branches.length > 0) {
    geoOr.push({ branch_code: { in: branches } });
    geoOr.push({ branch_codes: { hasSome: branches } });
  }
  if (warehouses.length > 0) {
    geoOr.push({ warehouse_id: { in: warehouses } });
    geoOr.push({ warehouse_ids: { hasSome: warehouses } });
  }
  const geoWhere: Prisma.WorkSlotWhereInput | null =
    geoOr.length === 0 ? null : geoOr.length === 1 ? geoOr[0]! : { OR: geoOr };

  if (!staffWhere && !geoWhere) return { id: { in: [] } };
  if (staffWhere && !geoWhere) return staffWhere;
  if (!staffWhere && geoWhere) return geoWhere;
  return { AND: [staffWhere!, geoWhere!] };
}
