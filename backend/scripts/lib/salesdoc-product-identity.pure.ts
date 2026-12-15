export type CatalogProductRow = {
  id: number;
  sku: string;
  name: string;
  sellCode: string | null;
  categoryId: number | null;
};

export type SalesDocProductRow = {
  id: string;
  /** Smart kod. Kod bo‘lmasa Sales Doctor id (`d0_10`) o‘zi. */
  sku: string;
  name: string;
  categoryKey: string;
};

export type ProductIdentityPlan = {
  links: Array<{ productId: number; sellCode: string }>;
  merges: Array<{ fromId: number; toId: number; sellCode: string }>;
  categories: Array<{ productId: number; categoryId: number }>;
  creates: Array<{ sku: string; sellCode: string; name: string; categoryId: number | null }>;
};

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function hasOwnSmartCode(row: SalesDocProductRow): boolean {
  const sku = row.sku.trim();
  return Boolean(sku) && norm(sku) !== norm(row.id);
}

/** Smart SKU ustun. Yo‘q bo‘lsa Sales Doctor id egasi, undan keyin placeholder. */
export function salesDocOwnerProductId(
  existing: Array<{ id: number; sku: string; sellCode: string | null }>,
  sd: { id: string; sku: string }
): number | null {
  const sdId = norm(sd.id);
  const smart = sd.sku.trim();
  if (smart && norm(smart) !== sdId) {
    const bySmart = existing.find((p) => norm(p.sku) === norm(smart));
    if (bySmart) return bySmart.id;
  }
  const byRealSell = existing.find(
    (p) => p.sellCode && norm(p.sellCode) === sdId && norm(p.sku) !== sdId
  );
  if (byRealSell) return byRealSell.id;
  const byPlaceholder = existing.find((p) => norm(p.sku) === sdId || (p.sellCode && norm(p.sellCode) === sdId));
  return byPlaceholder?.id ?? null;
}

/** Har bir Sales Doctor id uchun katalog egasi (smart SKU birinchi). */
export function indexSalesDocOwners(
  existing: Array<{ id: number; sku: string; sellCode: string | null }>,
  sd: Array<{ id: string; sku: string }>
): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of sd) {
    const id = row.id.trim();
    if (!id) continue;
    const owner = salesDocOwnerProductId(existing, row);
    if (owner != null) out.set(id, owner);
  }
  return out;
}

function categoryByKey(
  catalog: CatalogProductRow[],
  sd: SalesDocProductRow[]
): Map<string, number> {
  const bySku = new Map(catalog.map((p) => [norm(p.sku), p]));
  const votes = new Map<string, Map<number, number>>();
  for (const row of sd) {
    if (!hasOwnSmartCode(row) || !row.categoryKey.trim()) continue;
    const hit = bySku.get(norm(row.sku));
    if (!hit || hit.categoryId == null) continue;
    const bucket = votes.get(row.categoryKey) ?? new Map<number, number>();
    bucket.set(hit.categoryId, (bucket.get(hit.categoryId) ?? 0) + 1);
    votes.set(row.categoryKey, bucket);
  }
  const out = new Map<string, number>();
  for (const [key, bucket] of votes) {
    const ranked = [...bucket.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const best = ranked[0];
    const next = ranked[1];
    if (best && (!next || best[1] > next[1])) out.set(key, best[0]);
  }
  return out;
}

/**
 * Sales Doctor `code` — smart SKU. `id` (`d0_*`) — sell_code.
 * Placeholder (sku = d0_*) katalogdagi smart qatorga qo‘shiladi.
 */
export function planProductIdentityRepair(
  catalog: CatalogProductRow[],
  sd: SalesDocProductRow[]
): ProductIdentityPlan {
  const bySku = new Map<string, CatalogProductRow>();
  for (const row of catalog) {
    const key = norm(row.sku);
    if (!bySku.has(key)) bySku.set(key, row);
  }
  const categoriesOf = categoryByKey(catalog, sd);
  const links: ProductIdentityPlan["links"] = [];
  const merges: ProductIdentityPlan["merges"] = [];
  const categories: ProductIdentityPlan["categories"] = [];
  const creates: ProductIdentityPlan["creates"] = [];
  const creating = new Set<string>();

  for (const row of sd) {
    const sdId = row.id.trim();
    if (!sdId) continue;
    const mappedCategory = row.categoryKey.trim() ? (categoriesOf.get(row.categoryKey) ?? null) : null;
    const smart = hasOwnSmartCode(row) ? bySku.get(norm(row.sku)) : undefined;
    const placeholder = bySku.get(norm(sdId));

    if (smart) {
      const sell = smart.sellCode?.trim() ?? "";
      if (!sell) links.push({ productId: smart.id, sellCode: sdId.slice(0, 64) });
      if (placeholder && placeholder.id !== smart.id) {
        merges.push({ fromId: placeholder.id, toId: smart.id, sellCode: sdId.slice(0, 64) });
      }
      if (smart.categoryId == null && mappedCategory != null) {
        categories.push({ productId: smart.id, categoryId: mappedCategory });
      }
      continue;
    }

    if (placeholder) {
      if (placeholder.categoryId == null && mappedCategory != null) {
        categories.push({ productId: placeholder.id, categoryId: mappedCategory });
      }
      continue;
    }

    const sku = (hasOwnSmartCode(row) ? row.sku.trim() : sdId).slice(0, 64);
    if (creating.has(norm(sku))) continue;
    creating.add(norm(sku));
    creates.push({
      sku,
      sellCode: sdId.slice(0, 64),
      name: row.name.trim().slice(0, 300) || sku,
      categoryId: mappedCategory
    });
  }

  return { links, merges, categories, creates };
}
