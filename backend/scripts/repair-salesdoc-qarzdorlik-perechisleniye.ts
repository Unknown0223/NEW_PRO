/**
 * Andijon / Namangan / Qoqon: d0_2 | Qarzdorlik 2025 →
 * tip nomi + Перечисление + is_consignment + comment «Qarzdorlik 2025».
 *
 * npx tsx scripts/repair-salesdoc-qarzdorlik-perechisleniye.ts
 */
import { prisma } from "../src/config/database";
import { applySalesDocPriceCatalog } from "./lib/salesdoc-price-catalog";
import {
  SALESDOC_PERECHISLENIYE_PAYMENT_ID,
  SALESDOC_PRICE_TYPE_ALIASES
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";
import type { SdPriceType } from "./lib/salesdoc-andijon-dates";

const TENANT = 1;
const WH_CODES = ["001", "f2-WH", "f5-WH"] as const;
const MATCH_TYPES = ["d0_2", "Qarzdorlik 2025"] as const;

async function main() {
  const warehouses = await prisma.warehouse.findMany({
    where: { tenant_id: TENANT, code: { in: [...WH_CODES] } },
    select: { id: true, code: true, name: true }
  });
  if (!warehouses.length) throw new Error("omborlar topilmadi");

  const catalogTypes: SdPriceType[] = Object.entries(SALESDOC_PRICE_TYPE_ALIASES).map(
    ([id, name]) => ({ id, name, kind: "sale" as const })
  );
  // Kontinent «Консигнация» ham katalogda bo‘lsin (naxt qoladi — override yo‘q).
  catalogTypes.push(
    { id: "d0_19", name: "Консигнация", kind: "sale" },
    { id: "d0_20", name: "Консигнация_B", kind: "sale" },
    { id: "d0_1", name: "Naxt_B", kind: "sale" },
    { id: "d0_17", name: "NAXT", kind: "sale" },
    { id: "d0_3", name: "Terminal", kind: "sale" },
    { id: "d0_15", name: "Eski qarz", kind: "sale" },
    { id: "d0_5", name: "ruchnoy", kind: "sale" }
  );
  const priceTypes = await applySalesDocPriceCatalog(prisma, catalogTypes);

  const summary: Array<Record<string, unknown>> = [];
  for (const wh of warehouses) {
    const before = await prisma.order.count({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        OR: MATCH_TYPES.map((price_type) => ({ price_type }))
      }
    });
    const updated = await prisma.order.updateMany({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        OR: MATCH_TYPES.map((price_type) => ({ price_type }))
      },
      data: {
        price_type: "Qarzdorlik 2025",
        payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
        is_consignment: true,
        comment: "Qarzdorlik 2025"
      }
    });
    const after = await prisma.order.count({
      where: {
        tenant_id: TENANT,
        warehouse_id: wh.id,
        price_type: "Qarzdorlik 2025",
        payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
        is_consignment: true,
        comment: "Qarzdorlik 2025"
      }
    });
    summary.push({
      code: wh.code,
      name: wh.name,
      matched: before,
      updated: updated.count,
      ready: after
    });
  }

  console.log(JSON.stringify({ priceTypes, warehouses: summary }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
