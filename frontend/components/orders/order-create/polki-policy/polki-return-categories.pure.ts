/**
 * Polki «Категории» — qatorlardan (savdo), agent katalogiga bog‘lanmasdan.
 * Katalogda yo‘q / category_id null bo‘lsa ham chip chiqadi.
 */

export const POLKI_UNCATEGORIZED_CATEGORY_ID = -1;

export type PolkiCategoryChip = { id: number; name: string };

export type PolkiRowCategorySource = {
  category_id: number | null;
};

/**
 * Qaytarish qatorlaridan kategoriya chiplari.
 * `catalog` faqat nom uchun; a’zolik shart emas.
 */
export function buildPolkiReturnCategories(
  rows: ReadonlyArray<PolkiRowCategorySource>,
  catalog: ReadonlyArray<PolkiCategoryChip>
): PolkiCategoryChip[] {
  if (rows.length === 0) return [];

  const nameById = new Map<number, string>();
  for (const c of catalog) {
    if (!Number.isFinite(c.id)) continue;
    const n = (c.name ?? "").trim();
    if (n) nameById.set(c.id, n);
  }

  const ids = new Set<number>();
  let hasUncategorized = false;
  for (const r of rows) {
    const cid = r.category_id;
    if (cid == null || !Number.isFinite(cid)) {
      hasUncategorized = true;
      continue;
    }
    ids.add(cid);
  }

  const out: PolkiCategoryChip[] = [...ids]
    .map((id) => ({
      id,
      name: nameById.get(id) ?? "Категория"
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  if (hasUncategorized) {
    out.push({ id: POLKI_UNCATEGORIZED_CATEGORY_ID, name: "Без категории" });
  }
  return out;
}

/** Qator tanlangan kategoriya filtriga mos keladimi. */
export function polkiRowMatchesSelectedCategory(
  row: PolkiRowCategorySource,
  activeCategoryId: number
): boolean {
  if (activeCategoryId === POLKI_UNCATEGORIZED_CATEGORY_ID) {
    return row.category_id == null || !Number.isFinite(row.category_id);
  }
  return row.category_id === activeCategoryId;
}

/**
 * Auto-bonus / API `category_ids` — faqat musbat id.
 * «Без категории» (-1) tanlangan bo‘lsa null: filtr yuborilmasin (null category qatorlar tushib qolmasin).
 */
export function polkiCategoryIdsForApi(
  selectedCategoryIds: ReadonlyArray<number>
): number[] | null {
  if (selectedCategoryIds.some((id) => id === POLKI_UNCATEGORIZED_CATEGORY_ID)) {
    return null;
  }
  const positive = selectedCategoryIds.filter((id) => Number.isFinite(id) && id > 0);
  return positive.length > 0 ? positive : null;
}
