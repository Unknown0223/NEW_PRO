/**
 * Tenant bo‘yicha mahsulot nom dublikatlari hisoboti (o‘chirmaydi).
 * Usage: npx tsx scripts/report-product-name-duplicates.ts [tenantSlug=test1]
 */
import { prisma } from "../src/config/database";


async function main() {
  const slug = process.argv[2]?.trim() || "test1";
  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant) {
    console.error(`Tenant topilmadi: ${slug}`);
    process.exit(1);
  }

  const products = await prisma.product.findMany({
    where: { tenant_id: tenant.id },
    select: { id: true, sku: true, is_active: true, name: true }
  });
  const byName = new Map<string, typeof products>();
  for (const p of products) {
    const key = p.name.trim().toLowerCase();
    if (!key) continue;
    const arr = byName.get(key) ?? [];
    arr.push(p);
    byName.set(key, arr);
  }
  const groups = [...byName.values()]
    .filter((g) => g.length > 1)
    .map((g) => ({ sample_name: g[0]!.name, products: g }));
  console.log(`Tenant: ${slug} (id=${tenant.id})`);
  console.log(`Nom dublikat guruhlari: ${groups.length}`);
  console.log("");

  if (groups.length === 0) {
    console.log("Dublikat yo‘q.");
    return;
  }

  for (const g of groups) {
    console.log(`— ${g.sample_name}`);
    for (const p of g.products) {
      console.log(
        `    id=${p.id}  sku=${p.sku}  active=${p.is_active}  name=${JSON.stringify(p.name)}`
      );
    }
  }

  console.log("");
  console.log(
    "Yo‘riqnoma: yangi dublikatlar create/import da bloklanadi. Mavjud juftliklarni qo‘lda birlashtiring yoki birini neaktiv qiling — avtomatik o‘chirish yo‘q."
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
