/**
 * Kunlik qaytarish nakladnoyi: hisobga olinadigan qaytarishlar.
 * Rad etilgan (`cancelled`) qaytarish omborga hech qachon kirmaydi — guruhda boshqa holatdagilar bo‘lsa,
 * miqdor/qatorlar yig‘indisiga qo‘shilmaydi. Hammasi rad etilgan bo‘lsa — hujjat ko‘rinishi uchun hammasi qoladi.
 */
export function countableReturns<T extends { status: string }>(list: T[]): T[] {
  const active = list.filter((r) => r.status !== "cancelled");
  return active.length > 0 ? active : list;
}
