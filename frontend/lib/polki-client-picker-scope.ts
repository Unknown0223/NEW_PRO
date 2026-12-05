/**
 * Create-context `clients` faqat ~400 qator (name sort) — to‘liq doira emas.
 * Qidiruvda `client_ids` AND qilib qo‘yilsa Cyrillic/nomlar tashqarida qoladi.
 * Bo‘sh browse uchun scope qolishi mumkin; matn/qidiruvda scope qo‘llanmasin.
 */
export function shouldApplyEligibleClientIdsScope(
  eligibleClientIds: number[] | undefined | null,
  search: string
): boolean {
  if (eligibleClientIds == null || eligibleClientIds.length === 0) return false;
  if (search.trim().length > 0) return false;
  return true;
}
