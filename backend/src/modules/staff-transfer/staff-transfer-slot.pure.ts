/** Ochiq kadr so'rovi band qilgan joy: boshqa xodimga biriktirilmaydi. */

export function slotAssignBlockedByOpenTransfer(
  reserved: { user_id: number | null } | null,
  newUserId: number
): boolean {
  if (!reserved) return false;
  if (reserved.user_id == null) return true;
  return reserved.user_id !== newUserId;
}
