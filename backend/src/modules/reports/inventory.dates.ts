import { Prisma } from "@prisma/client";
import { shipmentDateExpr } from "../orders/order-milestone-date";
import type { InventoryDateType } from "./inventory.types";

/** SalesDoc Inventorization date column expression. */
export function inventoryDateExpr(dateType: InventoryDateType): Prisma.Sql {
  if (dateType === "shipped_date") return shipmentDateExpr();
  return Prisma.sql`o.created_at`;
}
