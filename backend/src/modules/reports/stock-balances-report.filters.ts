import { prisma } from "../../config/database";

export async function getStockBalancesPivotFilterOptions(tenantId: number) {
  const [warehouses, categories] = await Promise.all([
    prisma.warehouse.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    }),
    prisma.productCategory.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    })
  ]);
  return {
    warehouses: warehouses.map((w: { id: number; name: string }) => ({ value: String(w.id), label: w.name })),
    categories: categories.map((c: { id: number; name: string }) => ({ value: String(c.id), label: c.name })),
    groups: [] as Array<{ value: string; label: string }>,
    qty_modes: [
      { value: "all", label: "Все" },
      { value: "positive", label: "Только положительные" },
      { value: "zero", label: "Нулевые" }
    ],
    purposes: [
      { value: "sales", label: "Продажи" },
      { value: "return", label: "Возврат" },
      { value: "reserve", label: "Резерв" }
    ],
    sorts: [
      { value: "name_asc", label: "Название А→Я" },
      { value: "name_desc", label: "Название Я→А" },
      { value: "available_desc", label: "Доступно ↓" }
    ]
  };
}