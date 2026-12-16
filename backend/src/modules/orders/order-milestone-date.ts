import { Prisma } from "@prisma/client";

/** Jurnal bo‘lmasa zakaz sanasi. Import qatorlari shu sana bilan yoziladi. */
export function shipmentDateExpr(): Prisma.Sql {
  return Prisma.sql`COALESCE(sl.shipped_at, sl.delivered_at, o.created_at)`;
}

export function deliveryDateExpr(): Prisma.Sql {
  return Prisma.sql`COALESCE(sl.delivered_at, sl.shipped_at, o.created_at)`;
}
