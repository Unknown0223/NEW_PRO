import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { isWorkSlotType } from "../work-slots/work-slots.constants";
import { directManagerId } from "./staff-hierarchy.pure";
import { fireRequestError, hireRequestError } from "./staff-transfer-hire.pure";
import { buildApprovalChain, buildHireApprovalChain } from "./staff-transfer.chain";
import { currentStep } from "./staff-transfer-approval.pure";
import { notifyUsers, userDisplayName } from "./staff-transfer.notify";
import { staffTransferRoleLabel } from "./staff-transfer-role-label.pure";
import { getStaffTransferSettings } from "./staff-transfer-settings.service";
import { probationDaysForRole } from "./staff-transfer-settings.pure";
import type { StaffTransferCreateInput } from "./staff-transfer.schema";

const BLOCKING_STATUSES = ["pending", "approved", "returned"];

async function assertSlot(tenantId: number, toRole: string, slotId: number | null | undefined, occupantId?: number) {
  if (!isWorkSlotType(toRole)) return;
  if (!slotId) throw new Error("BAD_SLOT");
  const slot = await prisma.workSlot.findFirst({
    where: { id: slotId, tenant_id: tenantId, is_active: true, slot_type: toRole },
    select: { id: true, user_links: { where: { ended_at: null }, select: { user_id: true } } }
  });
  if (!slot) throw new Error("BAD_SLOT");
  if (slot.user_links.some((l) => occupantId == null || l.user_id !== occupantId)) throw new Error("SLOT_OCCUPIED");
  const reserved = await prisma.staffTransferRequest.findFirst({
    where: { tenant_id: tenantId, to_slot_id: slot.id, status: { in: BLOCKING_STATUSES } },
    select: { id: true }
  });
  if (reserved) throw new Error("SLOT_OCCUPIED");
}

async function assertCash(tenantId: number, toRole: string, deskId: number | null | undefined) {
  if (toRole !== "cashier") return;
  if (!deskId) throw new Error("CASH_DESK_REQUIRED");
  const desk = await prisma.cashDesk.findFirst({
    where: { id: deskId, tenant_id: tenantId, is_active: true },
    select: { id: true }
  });
  if (!desk) throw new Error("BAD_CASH_DESK");
}

export async function createHireRequest(tenantId: number, actorId: number, input: StaffTransferCreateInput) {
  const err = hireRequestError({
    to_role: input.to_role ?? "",
    user_id: input.user_id ?? 0,
    manager_id: input.to_manager_user_id ?? null
  });
  if (err) throw new Error(err);
  const user = await prisma.user.findFirst({
    where: { id: input.user_id!, tenant_id: tenantId, role: { not: "admin" } },
    select: { id: true, name: true, role: true }
  });
  if (!user) throw new Error("BAD_USER");
  const open = await prisma.staffTransferRequest.findFirst({
    where: { tenant_id: tenantId, user_id: user.id, status: { in: BLOCKING_STATUSES } },
    select: { id: true }
  });
  if (open) throw new Error("OPEN_REQUEST_EXISTS");
  await assertSlot(tenantId, input.to_role!, input.to_slot_id, user.id);
  await assertCash(tenantId, input.to_role!, input.to_cash_desk_id);
  const settings = await getStaffTransferSettings(tenantId);
  const managerId = input.to_manager_user_id ?? null;
  const chain = managerId
    ? await buildHireApprovalChain(tenantId, managerId, settings)
    : [];
  if (chain.length === 0) throw new Error("EMPTY_CHAIN");
  const effective = new Date(`${input.effective_date}T00:00:00.000Z`);
  if (Number.isNaN(effective.getTime())) throw new Error("BAD_DATE");

  const row = await prisma.staffTransferRequest.create({
    data: {
      tenant_id: tenantId,
      kind: "hire",
      user_id: user.id,
      from_role: user.role,
      to_role: input.to_role!,
      hire_name: user.name,
      to_slot_id: isWorkSlotType(input.to_role!) ? input.to_slot_id ?? null : null,
      to_cash_desk_id: input.to_role === "cashier" ? input.to_cash_desk_id ?? null : null,
      to_manager_user_id: managerId,
      effective_date: effective,
      approval_mode: input.approval_mode,
      reason: input.reason,
      probation_days: input.probation_days ?? probationDaysForRole(settings, input.to_role!),
      chain: chain as unknown as Prisma.InputJsonValue,
      created_by: actorId
    }
  });
  const first = currentStep(chain, []);
  const notify = input.approval_mode === "all" && first ? [first.user_id] : chain.map((c) => c.user_id);
  await notifyUsers(
    tenantId,
    notify,
    "Приём сотрудника: требуется решение",
    `${user.name}: ${staffTransferRoleLabel(input.to_role)}. Причина: ${input.reason}`
  );
  return row;
}

export async function createFireRequest(tenantId: number, actorId: number, input: StaffTransferCreateInput) {
  if (!input.user_id) throw new Error("BAD_USER");
  const user = await prisma.user.findFirst({
    where: { id: input.user_id, tenant_id: tenantId },
    select: { id: true, role: true, is_active: true, manager_user_id: true, supervisor_user_id: true }
  });
  if (!user || fireRequestError({ user_id: user.id, is_active: user.is_active })) throw new Error("BAD_USER");
  if (user.role === "admin") throw new Error("ADMIN_TARGET");
  if (directManagerId(user) == null && user.role !== "director") throw new Error("NO_MANAGER");
  const open = await prisma.staffTransferRequest.findFirst({
    where: { tenant_id: tenantId, user_id: user.id, status: { in: BLOCKING_STATUSES } },
    select: { id: true }
  });
  if (open) throw new Error("OPEN_REQUEST_EXISTS");
  const settings = await getStaffTransferSettings(tenantId);
  const chain = await buildApprovalChain(tenantId, user.id, settings);
  if (chain.length === 0) throw new Error("EMPTY_CHAIN");
  const effective = new Date(`${input.effective_date}T00:00:00.000Z`);
  if (Number.isNaN(effective.getTime())) throw new Error("BAD_DATE");
  const row = await prisma.staffTransferRequest.create({
    data: {
      tenant_id: tenantId,
      kind: "fire",
      user_id: user.id,
      from_role: user.role,
      to_role: "dismissed",
      effective_date: effective,
      approval_mode: input.approval_mode,
      reason: input.reason,
      probation_days: 0,
      chain: chain as unknown as Prisma.InputJsonValue,
      created_by: actorId
    }
  });
  const name = await userDisplayName(tenantId, user.id);
  const first = currentStep(chain, []);
  const notify = input.approval_mode === "all" && first ? [first.user_id] : chain.map((c) => c.user_id);
  await notifyUsers(
    tenantId,
    notify,
    "Увольнение: требуется решение",
    `${name}: ${staffTransferRoleLabel(user.role)}. Причина: ${input.reason}`
  );
  return row;
}
