import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";

export type ConsignmentSlotPatchTarget = {
  slotId: number;
  userId: number | null;
};

export async function resolveConsignmentSlotPatchTarget(
  tenantId: number,
  input: { slot_id?: number | null; user_id?: number | null }
): Promise<ConsignmentSlotPatchTarget> {
  if (input.slot_id != null && input.slot_id > 0) {
    const slot = await prisma.workSlot.findFirst({
      where: {
        id: input.slot_id,
        tenant_id: tenantId,
        slot_type: "agent",
        is_active: true,
        deleted_at: null
      },
      select: {
        id: true,
        user_links: {
          where: { ended_at: null },
          take: 1,
          select: { user_id: true }
        }
      }
    });
    if (!slot) throw new Error("BAD_AGENT_ROW");
    return { slotId: slot.id, userId: slot.user_links[0]?.user_id ?? null };
  }
  if (input.user_id != null && input.user_id > 0) {
    const link = await prisma.slotUserLink.findFirst({
      where: {
        tenant_id: tenantId,
        user_id: input.user_id,
        ended_at: null,
        slot: { tenant_id: tenantId, slot_type: "agent", is_active: true, deleted_at: null }
      },
      select: { slot_id: true, user_id: true }
    });
    if (!link) throw new Error("NO_WORKPLACE");
    return { slotId: link.slot_id, userId: link.user_id };
  }
  throw new Error("BAD_AGENT_ROW");
}

export async function writeConsignmentToSlotAndOccupant(
  tx: Prisma.TransactionClient,
  tenantId: number,
  target: ConsignmentSlotPatchTarget,
  patch: {
    consignment?: boolean;
    consignment_limit_amount?: Prisma.Decimal | null;
    consignment_ignore_previous_months_debt?: boolean;
    consignment_updated_at?: Date;
  }
): Promise<void> {
  const slotData: Prisma.WorkSlotUpdateInput = {};
  if (patch.consignment !== undefined) slotData.consignment = patch.consignment;
  if (patch.consignment_limit_amount !== undefined) {
    slotData.consignment_limit_amount = patch.consignment_limit_amount;
  }
  if (patch.consignment_ignore_previous_months_debt !== undefined) {
    slotData.consignment_ignore_previous_months_debt =
      patch.consignment_ignore_previous_months_debt;
  }
  if (Object.keys(slotData).length > 0) {
    await tx.workSlot.update({ where: { id: target.slotId }, data: slotData });
  }
  if (target.userId == null) return;
  const userData: Prisma.UserUpdateManyMutationInput = {};
  if (patch.consignment !== undefined) userData.consignment = patch.consignment;
  if (patch.consignment_limit_amount !== undefined) {
    userData.consignment_limit_amount = patch.consignment_limit_amount;
  }
  if (patch.consignment_ignore_previous_months_debt !== undefined) {
    userData.consignment_ignore_previous_months_debt =
      patch.consignment_ignore_previous_months_debt;
  }
  if (patch.consignment_updated_at !== undefined) {
    userData.consignment_updated_at = patch.consignment_updated_at;
  }
  if (Object.keys(userData).length === 0) return;
  const res = await tx.user.updateMany({
    where: { id: target.userId, tenant_id: tenantId, role: "agent" },
    data: userData
  });
  if (res.count !== 1) throw new Error("BAD_AGENT_ROW");
}
