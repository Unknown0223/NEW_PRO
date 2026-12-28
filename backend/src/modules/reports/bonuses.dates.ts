import { Prisma } from "@prisma/client";
import { shipmentDateExpr } from "../orders/order-milestone-date";
import type { BonusesDateType } from "./bonuses-report.types";

/** SalesDoc bonusReport date column expression. */
export function bonusesDateExpr(dateType: BonusesDateType): Prisma.Sql {
  if (dateType === "shipped_date") return shipmentDateExpr();
  return Prisma.sql`o.created_at`;
}
