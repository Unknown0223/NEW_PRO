import { Prisma } from "@prisma/client";

/** Faqat haqiqiy jo‘natish jurnali. Otgruzkasi yo‘q zakaz «Дата отгрузки» ga kirmaydi. */
export function shipmentDateExpr(): Prisma.Sql {
  return Prisma.sql`sl.shipped_at`;
}

export function deliveryDateExpr(): Prisma.Sql {
  return Prisma.sql`COALESCE(sl.delivered_at, sl.shipped_at, o.created_at)`;
}
