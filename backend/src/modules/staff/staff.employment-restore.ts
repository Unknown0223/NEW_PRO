import { prisma } from "../../config/database";
import { assignUserToSlot } from "../work-slots/work-slots.assign";
import { pickSlotIdToRestore } from "./staff.employment-restore.pure";

const RESTORE_NOTE = "Сотрудник возвращён на прежнее рабочее место";

/** Qayta faollashtirilgan xodimni oxirgi bo‘sh ish o‘rniga (va SVR jamoasiga) qaytaradi. */
export async function restoreLastWorkplaceAfterRehire(
  tenantId: number,
  userId: number,
  actorUserId: number | null
): Promise<number | null> {
  const open = await prisma.slotUserLink.findFirst({
    where: { tenant_id: tenantId, user_id: userId, ended_at: null },
    select: { slot_id: true }
  });
  const last = await prisma.slotUserLink.findFirst({
    where: { tenant_id: tenantId, user_id: userId, ended_at: { not: null } },
    orderBy: { ended_at: "desc" },
    select: {
      slot_id: true,
      slot: { select: { is_active: true, deleted_at: true } }
    }
  });
  const occupied =
    last == null
      ? false
      : (await prisma.slotUserLink.findFirst({
          where: { tenant_id: tenantId, slot_id: last.slot_id, ended_at: null },
          select: { id: true }
        })) != null;

  const slotId = pickSlotIdToRestore({
    openSlotId: open?.slot_id ?? null,
    lastEnded:
      last == null
        ? null
        : {
            slot_id: last.slot_id,
            slot_active: last.slot.is_active,
            slot_deleted: last.slot.deleted_at != null,
            occupied
          }
  });
  if (slotId == null) return null;

  const taken = await prisma.slotUserLink.findFirst({
    where: { tenant_id: tenantId, slot_id: slotId, ended_at: null },
    select: { id: true }
  });
  if (taken) return null;

  await assignUserToSlot(tenantId, slotId, userId, actorUserId, RESTORE_NOTE, {
    vacantOnly: true
  });
  return slotId;
}
