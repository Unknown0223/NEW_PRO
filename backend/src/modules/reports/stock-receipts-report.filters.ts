import { prisma } from "../../config/database";

export async function getStockReceiptsPivotFilterOptions(tenantId: number) {
  const [warehouses, categories, suppliers] = await Promise.all([
    prisma.warehouse.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    }),
    prisma.productCategory.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    }),
    prisma.supplier.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    })
  ]);
  return {
    warehouses: warehouses.map((w) => ({ value: String(w.id), label: w.name })),
    categories: categories.map((c) => ({ value: String(c.id), label: c.name })),
    suppliers: suppliers.map((s) => ({ value: String(s.id), label: s.name }))
  };
}