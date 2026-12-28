import type { Prisma } from "@prisma/client";
import { applyAccessResetToRoleDefaultTx } from "../access/access.reset.service";
import { assignUserToSlotTx, unassignUserFromSlotTx } from "../work-slots/work-slots.assign";
import { isWorkSlotType } from "../work-slots/work-slots.constants";

type Tx = Prisma.TransactionClient;

type HireFireRow = {
  kind: string;
  hire_name: string | null;
  hire_login: string | null;
  hire_password_hash: string | null;
  to_role: string;
  to_slot_id: number | null;
  to_cash_desk_id: number | null;
  to_manager_user_id: number | null;
  created_by: number;
  user_id: number | null;
  effective_date: Date;
  id: number;
};

async function placeHiredUserTx(
  tx: Tx,
  tenantId: number,
  reqRow: HireFireRow,
  userId: number,
  fromRole: string
): Promise<void> {
  await applyAccessResetToRoleDefaultTx(tx, tenantId, userId, reqRow.to_role);
  const currentLink = await tx.slotUserLink.findFirst({
    where: { tenant_id: tenantId, user_id: userId, ended_at: null },
    select: { slot_id: true }
  });
  if (currentLink && currentLink.slot_id !== reqRow.to_slot_id) {
    await unassignUserFromSlotTx(tx, tenantId, currentLink.slot_id, reqRow.created_by, "Приём сотрудника");
  }
  if (reqRow.to_slot_id && isWorkSlotType(reqRow.to_role)) {
    await assignUserToSlotTx(tx, tenantId, reqRow.to_slot_id, userId, reqRow.created_by, "Приём сотрудника");
  }
  if (reqRow.to_role === "cashier" && reqRow.to_cash_desk_id) {
    await tx.cashDeskUserLink.deleteMany({
      where: { user_id: userId, cash_desk: { tenant_id: tenantId } }
    });
    await tx.cashDeskUserLink.create({
      data: { cash_desk_id: reqRow.to_cash_desk_id, user_id: userId, link_role: "cashier" }
    });
  }
  await tx.staffRoleHistory.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      from_role: fromRole,
      to_role: reqRow.to_role,
      effective_date: reqRow.effective_date,
      request_id: reqRow.id
    }
  });
}

export async function applyHireTx(tx: Tx, tenantId: number, reqRow: HireFireRow): Promise<number> {
  if (reqRow.user_id) {
    const existing = await tx.user.findFirst({
      where: { id: reqRow.user_id, tenant_id: tenantId, role: { not: "admin" } },
      select: { id: true, role: true }
    });
    if (!existing) throw new Error("BAD_USER");
    await tx.user.updateMany({
      where: { id: existing.id, tenant_id: tenantId },
      data: {
        role: reqRow.to_role,
        manager_user_id: reqRow.to_manager_user_id,
        supervisor_user_id: reqRow.to_role === "agent" ? reqRow.to_manager_user_id : null,
        hired_at: reqRow.effective_date,
        dismissed_at: null,
        is_active: true
      }
    });
    await placeHiredUserTx(tx, tenantId, reqRow, existing.id, existing.role);
    return existing.id;
  }
  if (!reqRow.hire_name || !reqRow.hire_login || !reqRow.hire_password_hash) throw new Error("BAD_USER");
  const created = await tx.user.create({
    data: {
      tenant_id: tenantId,
      name: reqRow.hire_name,
      login: reqRow.hire_login,
      password_hash: reqRow.hire_password_hash,
      role: reqRow.to_role,
      manager_user_id: reqRow.to_manager_user_id,
      supervisor_user_id: reqRow.to_role === "agent" ? reqRow.to_manager_user_id : null,
      hired_at: reqRow.effective_date,
      is_active: true
    }
  });
  await placeHiredUserTx(tx, tenantId, reqRow, created.id, "");
  await tx.staffTransferRequest.updateMany({
    where: { id: reqRow.id, tenant_id: tenantId },
    data: { user_id: created.id }
  });
  return created.id;
}

export async function applyFireTx(tx: Tx, tenantId: number, reqRow: HireFireRow): Promise<void> {
  if (reqRow.user_id == null) throw new Error("BAD_USER");
  const user = await tx.user.findFirst({
    where: { id: reqRow.user_id, tenant_id: tenantId },
    select: { id: true, role: true }
  });
  if (!user) throw new Error("BAD_USER");
  const currentLink = await tx.slotUserLink.findFirst({
    where: { tenant_id: tenantId, user_id: user.id, ended_at: null },
    select: { slot_id: true }
  });
  if (currentLink) {
    await unassignUserFromSlotTx(tx, tenantId, currentLink.slot_id, reqRow.created_by, "Увольнение");
  }
  await tx.cashDeskUserLink.deleteMany({ where: { user_id: user.id } });
  await tx.user.updateMany({
    where: { id: user.id, tenant_id: tenantId },
    data: { is_active: false, dismissed_at: new Date() }
  });
  await tx.refreshToken.updateMany({
    where: { tenant_id: tenantId, user_id: user.id, revoked_at: null },
    data: { revoked_at: new Date() }
  });
  await tx.staffRoleHistory.create({
    data: {
      tenant_id: tenantId,
      user_id: user.id,
      from_role: user.role,
      to_role: "dismissed",
      effective_date: reqRow.effective_date,
      request_id: reqRow.id
    }
  });
}
