/**
 * Перемещение товара / между филиалами — maqsad:
 * tenant ichidagi istalgan ombordan istalgan omborga tovar ko‘chirish.
 * Dostup / ish o‘rni `warehouse_ids` bog‘lovi bu yerda qo‘llanmaydi:
 * u «mening omborlarim» (ostatki va hokazo) uchun; transfer tanlovlari uchun emas.
 *
 * `GET /warehouses?purpose=transfer` → actor directory scope o‘tkazib yuboriladi.
 * Sahifa o‘zi `warehouse.peremeshchenie*` bilan himoyalangan.
 */
export function skipWarehouseActorScopeForTransfer(purpose: string | undefined): boolean {
  return (purpose ?? "").trim() === "transfer";
}
