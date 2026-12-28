/** Kam qoldiq bildirishnomasi: nom bor bo‘lsa faqat nom. SKU qidiruv/ustun uchun. */
export function lowStockProductLabel(
  name: string | null | undefined,
  sku: string | null | undefined,
  productId: number
): string {
  const n = (name ?? "").trim();
  if (n) return n;
  const s = (sku ?? "").trim();
  if (s) return s;
  return `Товар #${productId}`;
}
