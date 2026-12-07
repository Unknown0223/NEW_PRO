/** SalesDoc zakaz raqami: Andijon `d0_*`, boshqa filial `f2-d0_*` / `f5-d0_*`. */
export const SALESDOC_RETURN_NUMBER = "^(f[0-9]-)?d0_";

/**
 * SalesDoc qaytarilgan savdo hujjati alohida pul emas.
 * Balansga qarz ham, to‘lov ham bo‘lib kirmaydi.
 * Ilovada urilgan vozvrat (raqami boshqa) va oddiy zakaz o‘z joyida qoladi.
 */
export function importedSalesDocReturnIsBalanceNeutral(orderType: string, orderNumber: string): boolean {
  return orderType === "return" && new RegExp(SALESDOC_RETURN_NUMBER).test(orderNumber.trim());
}
