/**
 * SalesDoc qaytaruv raqami: Andijon `d0_*`, Namangan `nm_d0_*` / `f2-d0_*`,
 * Qoqon fragmentlar olib tashlangach `qq_<raqam>` (eski `qq_d0_*` ham).
 */
export const SALESDOC_RETURN_NUMBER = "^(?:(?:f[0-9]-|nm_|qq_)?d0_|qq_\\d+$)";

/**
 * SalesDoc qaytarilgan savdo hujjati alohida pul emas.
 * Balansga qarz ham, to‘lov ham bo‘lib kirmaydi.
 * Ilovada urilgan vozvrat (raqami boshqa) va oddiy zakaz o‘z joyida qoladi.
 */
export function importedSalesDocReturnIsBalanceNeutral(orderType: string, orderNumber: string): boolean {
  return orderType === "return" && new RegExp(SALESDOC_RETURN_NUMBER).test(orderNumber.trim());
}
