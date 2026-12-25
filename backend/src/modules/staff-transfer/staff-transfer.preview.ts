import { prisma } from "../../config/database";
import { buildRoleDefaultKeys } from "../access/role-permission-presets";
import { isWorkSlotType } from "../work-slots/work-slots.constants";
import { directManagerId } from "./staff-hierarchy.pure";
import { buildApprovalChain } from "./staff-transfer.chain";
import { getStaffTransferSettings } from "./staff-transfer-settings.service";
import { isTransitionAllowed, probationDaysForRole } from "./staff-transfer-settings.pure";
import { previewDebtFromBalances, previewTeamCount } from "./staff-transfer-preview.pure";
import { managerRequiredForRole } from "./staff-transfer-lifecycle.pure";
import { webCredentialsNeeded } from "./staff-transfer-web.pure";

export type TransferPreviewInput = {
  user_id: number;
  to_role: string;
  to_slot_id?: number | null;
  to_cash_desk_id?: number | null;
};

/** «Что изменится»: dostup farqi, joy, kassa, rahbar, ochiq zakazlar va zanjir. */
export async function previewStaffTransfer(tenantId: number, input: TransferPreviewInput) {
  const user = await prisma.user.findFirst({
    where: { id: input.user_id, tenant_id: tenantId },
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
  const settings = await getStaffTransferSettings(tenantId);

  const before = new Set(buildRoleDefaultKeys(user.role));
  const after = new Set(buildRoleDefaultKeys(input.to_role));
  const currentSlot = await prisma.slotUserLink.findFirst({
    where: { tenant_id: tenantId, user_id: user.id, ended_at: null },
    select: { slot: { select: { id: true, slot_code: true, label: true, slot_type: true } } }
  });
  const targetSlot = input.to_slot_id
    ? await prisma.workSlot.findFirst({
        where: { id: input.to_slot_id, tenant_id: tenantId },
        select: {
          id: true,
          slot_code: true,
          label: true,
          slot_type: true,
          is_active: true,
          user_links: { where: { ended_at: null }, select: { user_id: true } }
        }
      })
    : null;
  const cashDesk = input.to_cash_desk_id
    ? await prisma.cashDesk.findFirst({
        where: { id: input.to_cash_desk_id, tenant_id: tenantId },
        select: { id: true, name: true, is_active: true }
      })
    : null;
  const cashLinks = await prisma.cashDeskUserLink.count({ where: { user_id: user.id } });
  const openOrders = await prisma.order.count({
    where: {
      tenant_id: tenantId,
      status: { notIn: ["delivered", "cancelled", "returned"] },
      OR: [{ agent_id: user.id }, { expeditor_user_id: user.id }]
    }
  });
  const teamUsers = await prisma.user.findMany({
    where: { tenant_id: tenantId, is_active: true },
    select: { id: true, role: true, manager_user_id: true, supervisor_user_id: true }
  });
  const teamCount = previewTeamCount(user.id, teamUsers);
  const teamAgentIds = teamUsers
    .filter((u) => {
      if (u.id === user.id) return false;
      if (u.manager_user_id != null) return u.manager_user_id === user.id;
      return u.role === "agent" && u.supervisor_user_id === user.id;
    })
    .map((u) => u.id);
  const assigned = await prisma.clientAgentAssignment.findMany({
    where: {
      tenant_id: tenantId,
      OR: [
        { agent_id: user.id },
        { expeditor_user_id: user.id },
        ...(teamAgentIds.length > 0 ? [{ agent_id: { in: teamAgentIds } }] : [])
      ]
    },
    select: { client_id: true }
  });
  const clientIds = [...new Set(assigned.map((a) => a.client_id))];
  const balances =
    clientIds.length === 0
      ? []
      : (
          await prisma.clientBalance.findMany({
            where: { tenant_id: tenantId, client_id: { in: clientIds } },
            select: { balance: true }
          })
        ).map((b) => Number(b.balance));
  const debt = previewDebtFromBalances(balances);
  const chain = await buildApprovalChain(tenantId, user.id, settings);
  const chainUsers = await prisma.user.findMany({
    where: { tenant_id: tenantId, id: { in: chain.map((c) => c.user_id) } },
    select: { id: true, name: true, role: true }
  });

  const warnings: string[] = [];
  if (managerRequiredForRole(user.role) && !directManagerId({ ...user })) warnings.push("NO_MANAGER");
  if (chain.length === 0) warnings.push("EMPTY_CHAIN");
  if (!isTransitionAllowed(settings, user.role, input.to_role)) warnings.push("TRANSITION_NOT_ALLOWED");
  if (isWorkSlotType(input.to_role) && !input.to_slot_id) warnings.push("SLOT_REQUIRED");
  if (input.to_role === "cashier" && !input.to_cash_desk_id) warnings.push("CASH_DESK_REQUIRED");
  if (targetSlot && targetSlot.user_links.some((l) => l.user_id !== user.id)) warnings.push("SLOT_OCCUPIED");
  if (targetSlot && targetSlot.slot_type !== input.to_role) warnings.push("SLOT_TYPE_MISMATCH");
  if (openOrders > 0) warnings.push("OPEN_ORDERS");
  if (debt.clients > 0) warnings.push("CLIENT_DEBT");
  if (teamCount > 0) warnings.push("HAS_TEAM");
  const web = webCredentialsNeeded(user.role, input.to_role, user);
  if (web.login) warnings.push("WEB_LOGIN_REQUIRED");
  if (web.password) warnings.push("WEB_PASSWORD_REQUIRED");

  return {
    user: { id: user.id, role: user.role },
    to_role: input.to_role,
    access: {
      added: [...after].filter((k) => !before.has(k)).sort(),
      removed: [...before].filter((k) => !after.has(k)).sort()
    },
    current_slot: currentSlot?.slot ?? null,
    target_slot: targetSlot
      ? { id: targetSlot.id, slot_code: targetSlot.slot_code, label: targetSlot.label, slot_type: targetSlot.slot_type }
      : null,
    cash_desk: cashDesk,
    cash_links_removed: user.role === "cashier" && input.to_role !== "cashier" ? cashLinks : 0,
    open_orders: openOrders,
    team_count: teamCount,
    debt_clients: debt.clients,
    debt_amount: debt.amount,
    web_login_required: web.login,
    web_password_required: web.password,
    probation_days: probationDaysForRole(settings, input.to_role),
    chain: chain.map((c) => ({ ...c, ...(chainUsers.find((u) => u.id === c.user_id) ?? { name: "", role: "" }) })),
    warnings
  };
}
