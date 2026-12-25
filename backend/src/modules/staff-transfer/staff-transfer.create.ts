import type { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../../config/database";
import { isWorkSlotType } from "../work-slots/work-slots.constants";
import { webCredentialsNeeded } from "./staff-transfer-web.pure";
import { directManagerId } from "./staff-hierarchy.pure";
import { buildApprovalChain } from "./staff-transfer.chain";
import { currentStep } from "./staff-transfer-approval.pure";
import { notifyUsers, userDisplayName } from "./staff-transfer.notify";
import { staffTransferRoleLabel } from "./staff-transfer-role-label.pure";
import { getStaffTransferSettings } from "./staff-transfer-settings.service";
import { isTransitionAllowed, probationDaysForRole } from "./staff-transfer-settings.pure";
import { canCancelStaffTransfer, canResubmitStaffTransfer, managerRequiredForRole } from "./staff-transfer-lifecycle.pure";
import type { StaffTransferCreateInput } from "./staff-transfer.schema";

const BLOCKING_STATUSES = ["pending", "approved", "returned"];

/** HR so'rov yaratadi. Xatolar: BAD_USER, ADMIN_TARGET, TRANSITION_NOT_ALLOWED, NO_MANAGER, EMPTY_CHAIN,
 *  OPEN_REQUEST_EXISTS, BAD_SLOT, SLOT_OCCUPIED, CASH_DESK_REQUIRED, BAD_CASH_DESK, BAD_DATE. */
export async function createStaffTransfer(
  tenantId: number,
  actorId: number,
  input: StaffTransferCreateInput
) {
  if (input.kind === "hire") {
    const { createHireRequest } = await import("./staff-transfer.hire");
    return createHireRequest(tenantId, actorId, input);
  }
  if (input.kind === "fire") {
    const { createFireRequest } = await import("./staff-transfer.hire");
    return createFireRequest(tenantId, actorId, input);
  }
  if (!input.user_id || !input.to_role) throw new Error("BAD_USER");
  const user = await prisma.user.findFirst({
    where: { id: input.user_id, tenant_id: tenantId, is_active: true },
    select: {
      id: true,
      role: true,
      manager_user_id: true,
      supervisor_user_id: true,
      is_active: true,
      login: true,
      password_hash: true,
      must_change_password: true
    }
  });
  if (!user) throw new Error("BAD_USER");
  if (input.to_role === "admin" || user.role === "admin") throw new Error("ADMIN_TARGET");

  const needWeb = webCredentialsNeeded(user.role, input.to_role, user);
  if (needWeb.login && !input.web_login) throw new Error("WEB_LOGIN_REQUIRED");
  if (needWeb.password && !input.web_password) throw new Error("WEB_PASSWORD_REQUIRED");
  if (input.web_login) {
    const taken = await prisma.user.findFirst({
      where: { tenant_id: tenantId, login: input.web_login, NOT: { id: user.id } },
      select: { id: true }
    });
    if (taken) throw new Error("LOGIN_TAKEN");
  }

  const settings = await getStaffTransferSettings(tenantId);
  if (!isTransitionAllowed(settings, user.role, input.to_role)) throw new Error("TRANSITION_NOT_ALLOWED");
  if (managerRequiredForRole(user.role) && directManagerId(user) == null) throw new Error("NO_MANAGER");

  const open = await prisma.staffTransferRequest.findFirst({
    where: { tenant_id: tenantId, user_id: user.id, status: { in: BLOCKING_STATUSES } },
    select: { id: true }
  });
  if (open) throw new Error("OPEN_REQUEST_EXISTS");

  const effective = new Date(`${input.effective_date}T00:00:00.000Z`);
  if (Number.isNaN(effective.getTime())) throw new Error("BAD_DATE");

  if (isWorkSlotType(input.to_role)) {
    if (!input.to_slot_id) throw new Error("BAD_SLOT");
    const slot = await prisma.workSlot.findFirst({
      where: { id: input.to_slot_id, tenant_id: tenantId, is_active: true, slot_type: input.to_role },
      select: { id: true, user_links: { where: { ended_at: null }, select: { user_id: true } } }
    });
    if (!slot) throw new Error("BAD_SLOT");
    if (slot.user_links.some((l) => l.user_id !== user.id)) throw new Error("SLOT_OCCUPIED");
    // Bo'sh joy so'rov ochiq turganda band: boshqa ochiq so'rov shu joyni tanlagan bo'lsa rad.
    const reserved = await prisma.staffTransferRequest.findFirst({
      where: { tenant_id: tenantId, to_slot_id: slot.id, status: { in: BLOCKING_STATUSES } },
      select: { id: true }
    });
    if (reserved) throw new Error("SLOT_OCCUPIED");
  }
  if (input.to_role === "cashier") {
    if (!input.to_cash_desk_id) throw new Error("CASH_DESK_REQUIRED");
    const desk = await prisma.cashDesk.findFirst({
      where: { id: input.to_cash_desk_id, tenant_id: tenantId, is_active: true },
      select: { id: true }
    });
    if (!desk) throw new Error("BAD_CASH_DESK");
  }
  if (input.to_manager_user_id) {
    const m = await prisma.user.findFirst({
      where: { id: input.to_manager_user_id, tenant_id: tenantId, is_active: true },
      select: { id: true }
    });
    if (!m || m.id === user.id) throw new Error("BAD_MANAGER");
  }

  const chain = await buildApprovalChain(tenantId, user.id, settings);
  if (chain.length === 0) throw new Error("EMPTY_CHAIN");

  const row = await prisma.staffTransferRequest.create({
    data: {
      tenant_id: tenantId,
      user_id: user.id,
      from_role: user.role,
      to_role: input.to_role,
      to_slot_id: isWorkSlotType(input.to_role) ? input.to_slot_id ?? null : null,
      to_cash_desk_id: input.to_role === "cashier" ? input.to_cash_desk_id ?? null : null,
      to_manager_user_id: input.to_manager_user_id ?? null,
      effective_date: effective,
      approval_mode: input.approval_mode,
      reason: input.reason,
      probation_days: input.probation_days ?? probationDaysForRole(settings, input.to_role),
      chain: chain as unknown as Prisma.InputJsonValue,
      created_by: actorId,
      web_login: needWeb.login ? input.web_login ?? null : null,
      web_password_hash: needWeb.password && input.web_password ? await bcrypt.hash(input.web_password, 12) : null
    }
  });

  const name = await userDisplayName(tenantId, user.id);
  const first = currentStep(chain, []);
  const notify = input.approval_mode === "all" && first ? [first.user_id] : chain.map((c) => c.user_id);
  await notifyUsers(
    tenantId,
    notify,
    "Перевод сотрудника: требуется решение",
    `${name}: ${staffTransferRoleLabel(user.role)} → ${staffTransferRoleLabel(input.to_role)}. Причина: ${input.reason}`
  );
  return row;
}

export async function cancelStaffTransfer(tenantId: number, id: number) {
  const row = await prisma.staffTransferRequest.findFirst({ where: { id, tenant_id: tenantId } });
  if (!row) throw new Error("NOT_FOUND");
  if (!canCancelStaffTransfer(row.status)) throw new Error("NOT_OPEN");
  const locked = await prisma.staffTransferRequest.updateMany({
    where: { id, tenant_id: tenantId, status: "pending" },
    data: { status: "cancelled", decided_at: new Date() }
  });
  if (locked.count !== 1) throw new Error("NOT_OPEN");
  return prisma.staffTransferRequest.findFirst({ where: { id, tenant_id: tenantId } });
}

/** Qaytarilgan so'rovni qayta yuborish: zanjir yangilanadi, eski tasdiqlar bekor. */
export async function resubmitStaffTransfer(tenantId: number, id: number) {
  const row = await prisma.staffTransferRequest.findFirst({ where: { id, tenant_id: tenantId } });
  if (!row) throw new Error("NOT_FOUND");
  if (!canResubmitStaffTransfer(row.status)) throw new Error("NOT_RETURNED");
  const settings = await getStaffTransferSettings(tenantId);
  let chain;
  if (row.kind === "hire") {
    if (row.to_manager_user_id == null) throw new Error("NO_MANAGER");
    const { buildHireApprovalChain } = await import("./staff-transfer.chain");
    chain = await buildHireApprovalChain(tenantId, row.to_manager_user_id, settings);
  } else {
    if (row.user_id == null) throw new Error("BAD_USER");
    chain = await buildApprovalChain(tenantId, row.user_id, settings);
  }
  if (chain.length === 0) throw new Error("EMPTY_CHAIN");

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const locked = await tx.staffTransferRequest.updateMany({
      where: { id, tenant_id: tenantId, status: "returned" },
      data: {
        status: "pending",
        decided_at: null,
        chain: chain as unknown as Prisma.InputJsonValue
      }
    });
    if (locked.count !== 1) throw new Error("NOT_RETURNED");
    await tx.staffTransferApproval.updateMany({
      where: { request_id: id, voided_at: null },
      data: { voided_at: now }
    });
  });

  const name = row.user_id != null ? await userDisplayName(tenantId, row.user_id) : (row.hire_name ?? "");
  const first = currentStep(chain, []);
  const notify = row.approval_mode === "all" && first ? [first.user_id] : chain.map((c) => c.user_id);
  await notifyUsers(
    tenantId,
    notify,
    "Перевод сотрудника: требуется решение",
    `${name}: ${staffTransferRoleLabel(row.from_role)} → ${staffTransferRoleLabel(row.to_role)}. Заявка отправлена повторно.`
  );
  return prisma.staffTransferRequest.findFirst({ where: { id, tenant_id: tenantId } });
}
