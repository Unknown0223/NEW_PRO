/**
 * Smart-kod egasi slotni «bo‘sh kodli» yangi user egallab olmasin.
 * Masalan: PMFAR003 = Tulkinov; Sultonov (codesiz) biriktirilmasin.
 */

export function assertSlotCodeOwnerNotUsurped(opts: {
  slotCode: string;
  currentUserCode: string | null | undefined;
  newUserCode: string | null | undefined;
  force?: boolean;
}): void {
  if (opts.force) return;
  const slot = (opts.slotCode ?? "").trim().toUpperCase();
  if (!slot) return;
  const cur = (opts.currentUserCode ?? "").trim().toUpperCase();
  const neu = (opts.newUserCode ?? "").trim().toUpperCase();
  if (cur && cur === slot && neu !== slot) {
    throw new Error("SLOT_CODE_OWNER_CONFLICT");
  }
}

export type SlotOwnerRow = {
  slotId: number;
  slotCode: string;
  linkedUserId: number | null;
  linkedUserCode: string | null;
  ownerUserId: number | null;
};

export type SlotOwnerRestore = {
  slotId: number;
  restoreUserId: number;
  dropUserId: number | null;
};

/** Slot code = user.code egasi bilan bog‘lanishni tiklash rejasi. */
export function planSlotOwnerRestores(rows: SlotOwnerRow[]): SlotOwnerRestore[] {
  const out: SlotOwnerRestore[] = [];
  for (const r of rows) {
    if (!r.ownerUserId) continue;
    if (r.linkedUserId === r.ownerUserId) continue;
    out.push({
      slotId: r.slotId,
      restoreUserId: r.ownerUserId,
      dropUserId: r.linkedUserId
    });
  }
  return out;
}
