/** SalesDoc pull dan phantom delivered buyurtmalarni bekor qilish rejasini. */

export function planCancelOrdersNotInSaleLines(
  saOrders: Array<{ id: number; number: string | null }>,
  saleLineOrderNumbers: ReadonlySet<string>
): number[] {
  if (saleLineOrderNumbers.size === 0) return [];
  const out: number[] = [];
  for (const o of saOrders) {
    if (!o.number || saleLineOrderNumbers.has(o.number)) continue;
    out.push(o.id);
  }
  return out;
}

export function countExcelCodesMissingInSa(
  excelCodes: ReadonlySet<string>,
  saCodes: ReadonlySet<string>
): number {
  let n = 0;
  for (const c of excelCodes) if (!saCodes.has(c)) n += 1;
  return n;
}

/** loadSalesDoc bilan bir xil: products + 05-buyurtma/sale-lines-*.json. */
export function salesDocNamanganPullReady(root: string, exists: (p: string) => boolean): boolean {
  if (!exists(`${root}/02-tovar/products.json`)) return false;
  // sale-lines fayllari katalogda borligi yetarli (bo‘sh oy skip loadSalesDoc ichida)
  return exists(`${root}/05-buyurtma`);
}
