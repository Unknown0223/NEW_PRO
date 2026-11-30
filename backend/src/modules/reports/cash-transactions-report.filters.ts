import { prisma } from "../../config/database";

export async function getCashTransactionsPivotFilterOptions(tenantId: number) {
  const desks = await prisma.cashDesk.findMany({
    where: { tenant_id: tenantId, deleted_at: null },
    select: { id: true, name: true },
    orderBy: [{ sort_order: "asc" }, { name: "asc" }]
  });
  return {
    cash_desks: desks.map((d) => ({ value: String(d.id), label: d.name }))
  };
}