import type { PrismaClient } from "@prisma/client";
import { indexSalesDocOwners } from "./salesdoc-product-identity.pure";

/** Smart SKU bo‘lsa shu mahsulot, aks holda sell_code / d0 placeholder. */
export async function salesDocProductIdByCode(
  db: PrismaClient,
  tenantId: number,
  sd: Array<{ id: string; sku: string }>
) {
  const products = await db.product.findMany({
    where: { tenant_id: tenantId },
    select: { id: true, sku: true, sell_code: true }
  });
  return indexSalesDocOwners(
    products.map((p) => ({ id: p.id, sku: p.sku, sellCode: p.sell_code })),
    sd
  );
}
