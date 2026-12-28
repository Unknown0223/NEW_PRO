import { Prisma } from "@prisma/client";

/** Kassa filtri. Ustun alias bilan: clients ham cash_desk_id tutadi. */
export function cashTransactionsDeskSql(alias: "p" | "e" | "sp", cashDeskId?: number): Prisma.Sql {
  if (cashDeskId == null) return Prisma.empty;
  if (alias === "p") return Prisma.sql`AND p.cash_desk_id = ${cashDeskId}`;
  if (alias === "e") return Prisma.sql`AND e.cash_desk_id = ${cashDeskId}`;
  return Prisma.sql`AND sp.cash_desk_id = ${cashDeskId}`;
}
