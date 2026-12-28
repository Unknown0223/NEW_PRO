import { prisma } from "../../config/database";
import { applyAccessResetToRoleDefaultTx } from "../access/access.reset.service";
import { ensureRoleByKey, ROLE_DEFAULT_RU_NAMES } from "../access/rbac.roles";
import { markPayrollDirty } from "../payroll/payroll.dirty";
import { assignUserToSlotTx, unassignUserFromSlotTx } from "../work-slots/work-slots.assign";
import { isWorkSlotType } from "../work-slots/work-slots.constants";
import { notifyUsers, userDisplayName } from "./staff-transfer.notify";
import { staffTransferRoleLabel } from "./staff-transfer-role-label.pure";
import { isDemotion, payrollEffectiveMonth } from "./staff-transfer-payroll.pure";

const todayUtc = () => new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");

/** Tasdiqlangan va sanasi kelgan bo'lsa qo'llaydi; aks holda `false`. */
export async function applyStaffTransferIfDue(tenantId: number, requestId: number): Promise<boolean> {
  const reqRow = await prisma.staffTransferRequest.findFirst({ where: { id: requestId, tenant_id: tenantId } });
  if (!reqRow || reqRow.status !== "approved" || reqRow.effective_date > todayUtc()) return false;
  await applyStaffTransfer(tenantId, requestId);
  return true;
}

/**
 * Kuchga kirish — bitta tranzaksiya: eski joydan chiqarish, rol, dostup, yangi joy yoki kassa,
 * rahbar, sessiya, tarix. Yarim holat qolmaydi.
 */
export async function applyStaffTransfer(tenantId: number, requestId: number): Promise<void> {
  const reqRow = await prisma.staffTransferRequest.findFirst({ where: { id: requestId, tenant_id: tenantId } });
  if (!reqRow) throw new Error("NOT_FOUND");
  if (reqRow.status !== "approved") throw new Error("NOT_APPROVED");
  if (reqRow.kind !== "fire") {
    const roleRow = await prisma.role.findFirst({
      where: { tenant_id: tenantId, key: reqRow.to_role },
      select: { id: true }
    });
    if (!roleRow) {
      await ensureRoleByKey(tenantId, reqRow.to_role, ROLE_DEFAULT_RU_NAMES[reqRow.to_role] ?? reqRow.to_role);
    }
  }

  await prisma.$transaction(async (tx) => {
    const locked = await tx.staffTransferRequest.updateMany({
      where: { id: requestId, tenant_id: tenantId, status: "approved" },
      data: { status: "applied", applied_at: new Date() }
    });
    if (locked.count !== 1) throw new Error("NOT_APPROVED");

    if (reqRow.kind === "hire") {
      const { applyHireTx } = await import("./staff-transfer.apply-hire");
      await applyHireTx(tx, tenantId, reqRow);
      return;
    }
    if (reqRow.kind === "fire") {
      const { applyFireTx } = await import("./staff-transfer.apply-hire");
      await applyFireTx(tx, tenantId, reqRow);
      return;
    }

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
    if (currentLink && currentLink.slot_id !== reqRow.to_slot_id) {
      await unassignUserFromSlotTx(tx, tenantId, currentLink.slot_id, reqRow.created_by, "Перевод сотрудника");
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        role: reqRow.to_role,
        ...(reqRow.to_manager_user_id ? { manager_user_id: reqRow.to_manager_user_id } : {}),
        ...(reqRow.to_role === "agent" && reqRow.to_manager_user_id
          ? { supervisor_user_id: reqRow.to_manager_user_id }
          : {}),
        ...(reqRow.web_login ? { login: reqRow.web_login } : {}),
        ...(reqRow.web_password_hash ? { password_hash: reqRow.web_password_hash, must_change_password: false } : {})
      }
    });
    await applyAccessResetToRoleDefaultTx(tx, tenantId, user.id, reqRow.to_role);

    if (reqRow.to_slot_id && isWorkSlotType(reqRow.to_role) && currentLink?.slot_id !== reqRow.to_slot_id) {
      await assignUserToSlotTx(tx, tenantId, reqRow.to_slot_id, user.id, reqRow.created_by, "Перевод сотрудника");
    }

    if (user.role === "cashier" && reqRow.to_role !== "cashier") {
      await tx.cashDeskUserLink.deleteMany({ where: { user_id: user.id, link_role: "cashier" } });
    }
    if (reqRow.to_role === "cashier" && reqRow.to_cash_desk_id) {
      await tx.cashDeskUserLink.upsert({
        where: { cash_desk_id_user_id: { cash_desk_id: reqRow.to_cash_desk_id, user_id: user.id } },
        create: { cash_desk_id: reqRow.to_cash_desk_id, user_id: user.id, link_role: "cashier" },
        update: { link_role: "cashier" }
      });
    }

    await tx.refreshToken.updateMany({
      where: { tenant_id: tenantId, user_id: user.id, revoked_at: null },
      data: { revoked_at: new Date() }
    });
    await tx.staffRoleHistory.create({
      data: {
        tenant_id: tenantId,
        user_id: user.id,
        from_role: user.role,
        to_role: reqRow.to_role,
        effective_date: reqRow.effective_date,
        request_id: reqRow.id
      }
    });
  });

  const applied = await prisma.staffTransferRequest.findFirst({ where: { id: requestId, tenant_id: tenantId } });
  const userId = applied?.user_id ?? reqRow.user_id;
  const ym = payrollEffectiveMonth(reqRow.effective_date, isDemotion(reqRow.from_role, reqRow.to_role));
  if (userId != null) {
    void markPayrollDirty(
      tenantId,
      { userIds: [userId], year: Number(ym.slice(0, 4)), month: Number(ym.slice(5, 7)) },
      "staff_transfer"
    );
  }
  const name = userId != null ? await userDisplayName(tenantId, userId) : (reqRow.hire_name ?? "");
  await notifyUsers(
    tenantId,
    [...(userId != null ? [userId] : []), reqRow.created_by],
    "Перевод вступил в силу",
    `${name}: ${staffTransferRoleLabel(reqRow.from_role)} → ${staffTransferRoleLabel(reqRow.to_role)}. Войдите заново.`
  );
}

/** Kunlik: sanasi kelgan tasdiqlangan so'rovlar. */
export async function applyDueStaffTransfers(): Promise<{ applied: number; failed: number }> {
  const due = await prisma.staffTransferRequest.findMany({
    where: { status: "approved", effective_date: { lte: todayUtc() } },
    select: { id: true, tenant_id: true },
    take: 500
  });
  let applied = 0;
  let failed = 0;
  for (const r of due) {
    try {
      await applyStaffTransfer(r.tenant_id, r.id);
      applied++;
    } catch {
      failed++;
    }
  }
  return { applied, failed };
}
