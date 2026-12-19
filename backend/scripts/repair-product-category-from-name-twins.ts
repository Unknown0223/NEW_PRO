/**
 * Bo‘sh product.category_id ni bir xil nomdagi katalog twin dan to‘ldirish.
 * npx tsx scripts/repair-product-category-from-name-twins.ts [--apply] [--allow-prod]
 * Prod: --allow-prod + ANDIJON_PROD_APPLY=1
 */
import { prisma } from "../src/config/database";
import { planProductCategoryFromNameTwins } from "./lib/salesdoc-product-category-twin.pure";

const TENANT = 1;

function assertDbTarget(allowProd: boolean) {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^.*@/, "").split("/")[0] ?? "";
  const local = host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  if (!local && !allowProd) {
    throw new Error(`faqat lokal yoki --allow-prod: ${host}`);
  }
  if (!local && allowProd && process.env.ANDIJON_PROD_APPLY !== "1") {
    throw new Error("prod uchun ANDIJON_PROD_APPLY=1 kerak");
  }
  return { host, local };
}

async function main() {
  const apply = process.argv.includes("--apply");
  const allowProd = process.argv.includes("--allow-prod");
  const target = assertDbTarget(allowProd);

  const products = await prisma.product.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, name: true, category_id: true, sku: true }
  });
  const plan = planProductCategoryFromNameTwins(
    products.map((p) => ({
      id: p.id,
      name: p.name,
      categoryId: p.category_id
    }))
  );

  console.log(
    JSON.stringify(
      {
        target,
        apply,
        planned: plan.length,
        samples: plan.slice(0, 20).map((p) => {
          const row = products.find((x) => x.id === p.productId);
          const twin = products.find((x) => x.id === p.twinProductId);
          return {
            sku: row?.sku,
            name: row?.name,
            categoryId: p.categoryId,
            twinSku: twin?.sku
          };
        })
      },
      null,
      2
    )
  );

  if (!apply) return;

  for (const p of plan) {
    await prisma.product.update({
      where: { id: p.productId },
      data: { category_id: p.categoryId }
    });
  }
  console.log(JSON.stringify({ applied: plan.length }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
