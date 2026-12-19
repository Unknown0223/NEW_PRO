/** Nom jufti bo‘yicha bo‘sh product.category_id ni katalogdagi twin dan to‘ldirish. */

export type ProductCategoryTwinRow = {
  id: number;
  name: string;
  categoryId: number | null;
};

export type ProductCategoryTwinPlan = {
  productId: number;
  categoryId: number;
  twinProductId: number;
};

export function planProductCategoryFromNameTwins(
  products: ProductCategoryTwinRow[]
): ProductCategoryTwinPlan[] {
  const byName = new Map<string, ProductCategoryTwinRow[]>();
  for (const p of products) {
    const key = p.name.trim().toLowerCase();
    if (!key) continue;
    const list = byName.get(key) ?? [];
    list.push(p);
    byName.set(key, list);
  }
  const out: ProductCategoryTwinPlan[] = [];
  for (const p of products) {
    if (p.categoryId != null) continue;
    const key = p.name.trim().toLowerCase();
    const twin = (byName.get(key) ?? [])
      .filter((t) => t.id !== p.id && t.categoryId != null)
      .sort((a, b) => a.id - b.id)[0];
    if (!twin || twin.categoryId == null) continue;
    out.push({
      productId: p.id,
      categoryId: twin.categoryId,
      twinProductId: twin.id
    });
  }
  return out;
}
