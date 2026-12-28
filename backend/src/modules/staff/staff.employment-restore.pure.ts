export type LastEndedWorkplace = {
  slot_id: number;
  slot_active: boolean;
  slot_deleted: boolean;
  occupied: boolean;
};

/** Nofaol qaytarilganda: oxirgi bo‘sh ish o‘rni, band bo‘lsa tegilmaydi. */
export function pickSlotIdToRestore(input: {
  openSlotId: number | null;
  lastEnded: LastEndedWorkplace | null;
}): number | null {
  if (input.openSlotId != null && input.openSlotId > 0) return null;
  const last = input.lastEnded;
  if (last == null) return null;
  if (!last.slot_active || last.slot_deleted || last.occupied) return null;
  return last.slot_id;
}
