export type PolkiWarehouseOption = { id: number; name: string };

/** Scope listdan chiqib ketgan manba omborni tanlovda qoldiradi (Fargona fallback bo‘lmasin). */
export function polkiWarehousesWithSource(
  warehouses: PolkiWarehouseOption[],
  source: PolkiWarehouseOption | null | undefined
): PolkiWarehouseOption[] {
  if (source == null || !Number.isFinite(source.id) || source.id < 1) return warehouses;
  if (warehouses.some((w) => w.id === source.id)) return warehouses;
  const name = source.name.trim() || `Склад #${source.id}`;
  return [{ id: source.id, name }, ...warehouses];
}
