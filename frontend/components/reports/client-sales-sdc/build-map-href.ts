export const CLIENT_SALES_MAP_MAX_IDS = 5000;

/** `/clients/map?ids=…` — musbat butun sonlar, first-seen dedupe, ≤5000; bo‘sh bo‘lsa null. */
export function buildClientSalesMapHref(ids: number[]): string | null {
  const seen = new Set<number>();
  for (const id of ids) {
    if (!Number.isInteger(id) || id <= 0) continue;
    seen.add(id);
    if (seen.size >= CLIENT_SALES_MAP_MAX_IDS) break;
  }
  if (seen.size === 0) return null;
  return `/clients/map?ids=${[...seen].join(",")}`;
}
