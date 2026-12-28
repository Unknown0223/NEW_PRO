import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { getActiveSlotForUser } from "../work-slots/work-slots.query.read";
import {
  syncSupervisorTeamToUsers,
  validateSuperviseeAgentSlotIds
} from "../work-slots/work-slots.supervisor-team";

type Tx = Prisma.TransactionClient;

/** Некорректный список подчинённых (не тот тенант, сам себе и т.п.). */
export class SuperviseePatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SuperviseePatchError";
  }
}

const superviseeSelect = {
  id: true,
  login: true,
  name: true,
  code: true,
  role: true,
  is_active: true
} as const;

export type AccessSuperviseeRow = {
  id: number;
  login: string;
  name: string;
  code: string | null;
  role: string;
  is_active: boolean;
};

async function supervisorSlotIdForUser(
  db: Tx | typeof prisma,
  tenantId: number,
  userId: number
): Promise<number | null> {
  const activeSlot = await getActiveSlotForUser(userId);
  if (activeSlot == null) return null;
  const slotMeta = await db.workSlot.findFirst({
    where: { id: activeSlot.slot_id, tenant_id: tenantId, deleted_at: null },
    select: { id: true, slot_type: true }
  });
  return slotMeta?.slot_type === "supervisor" ? slotMeta.id : null;
}

async function agentSlotIdsForUsers(
  db: Tx | typeof prisma,
  tenantId: number,
  userIds: number[]
): Promise<Map<number, number>> {
  if (userIds.length === 0) return new Map();
  const links = await db.slotUserLink.findMany({
    where: {
      tenant_id: tenantId,
      user_id: { in: userIds },
      ended_at: null,
      slot: { tenant_id: tenantId, slot_type: "agent", deleted_at: null }
    },
    select: { user_id: true, slot_id: true }
  });
  return new Map(links.map((l) => [l.user_id, l.slot_id]));
}

async function vacantTeamSlotIds(
  tx: Tx,
  tenantId: number,
  supervisorSlotId: number
): Promise<number[]> {
  const slot = await tx.workSlot.findFirst({
    where: { id: supervisorSlotId, tenant_id: tenantId, deleted_at: null },
    select: { supervisee_agent_slot_ids: true }
  });
  const teamIds = (slot?.supervisee_agent_slot_ids ?? []).filter(
    (id) => Number.isFinite(id) && id > 0
  );
  if (teamIds.length === 0) return [];
  const occupied = await tx.slotUserLink.findMany({
    where: { tenant_id: tenantId, slot_id: { in: teamIds }, ended_at: null },
    select: { slot_id: true }
  });
  const occupiedIds = new Set(occupied.map((l) => l.slot_id));
  return teamIds.filter((id) => !occupiedIds.has(id));
}

async function writeSupervisorTeam(
  tx: Tx,
  tenantId: number,
  supervisorSlotId: number,
  teamIds: number[]
): Promise<void> {
  await tx.workSlot.updateMany({
    where: { id: supervisorSlotId, tenant_id: tenantId, deleted_at: null },
    data: { supervisee_agent_slot_ids: teamIds }
  });
  await syncSupervisorTeamToUsers(tx, tenantId, supervisorSlotId);
}

async function replaceStaffLinks(
  tx: Tx,
  tenantId: number,
  userId: number,
  desired: number[]
): Promise<void> {
  await tx.userStaffLink.deleteMany({
    where: {
      tenant_id: tenantId,
      user_id: userId,
      ...(desired.length > 0 ? { staff_user_id: { notIn: desired } } : {})
    }
  });
  if (desired.length === 0) return;
  await tx.userStaffLink.createMany({
    data: desired.map((staff_user_id) => ({ tenant_id: tenantId, user_id: userId, staff_user_id })),
    skipDuplicates: true
  });
}

/** Доступ → Сотрудники: слот SVR пишет команду места, иначе — связи пользователя. */
export async function applyAccessSuperviseePatch(
  tx: Tx,
  tenantId: number,
  userId: number,
  rawIds: number[] | undefined,
  rbacRole: string
): Promise<void> {
  const desired = [...new Set(rawIds ?? [])];
  if (desired.includes(userId)) {
    throw new SuperviseePatchError("Нельзя назначить самого себя подчинённым.");
  }

  let found: { id: number; role: string }[] = [];
  if (desired.length > 0) {
    found = await tx.user.findMany({
      where: { tenant_id: tenantId, id: { in: desired } },
      select: { id: true, role: true }
    });
    if (found.length !== desired.length) {
      throw new SuperviseePatchError("Один или несколько пользователей не найдены в организации.");
    }
  }

  const supervisorSlotId = await supervisorSlotIdForUser(tx, tenantId, userId);
  if (supervisorSlotId != null) {
    let mapped: number[] = [];
    if (desired.length > 0) {
      const slotByUser = await agentSlotIdsForUsers(tx, tenantId, desired);
      const agentsWithoutSlot = found.filter((u) => u.role === "agent" && !slotByUser.has(u.id));
      if (agentsWithoutSlot.length > 0) {
        throw new SuperviseePatchError("Агента без рабочего места нельзя добавить в команду.");
      }
      try {
        mapped = await validateSuperviseeAgentSlotIds(tx, tenantId, [...slotByUser.values()]);
      } catch {
        throw new SuperviseePatchError("В команду можно добавить только агентов с рабочим местом.");
      }
    }
    const vacant = desired.length > 0 ? await vacantTeamSlotIds(tx, tenantId, supervisorSlotId) : [];
    await writeSupervisorTeam(tx, tenantId, supervisorSlotId, [...new Set([...mapped, ...vacant])]);
    await replaceStaffLinks(tx, tenantId, userId, desired);
    return;
  }

  await replaceStaffLinks(tx, tenantId, userId, desired);
  await tx.user.updateMany({
    where: {
      tenant_id: tenantId,
      supervisor_user_id: userId,
      ...(desired.length > 0 ? { id: { notIn: desired } } : {})
    },
    data: { supervisor_user_id: null }
  });
  if (desired.length > 0 && rbacRole === "supervisor") {
    await tx.user.updateMany({
      where: { tenant_id: tenantId, id: { in: desired } },
      data: { supervisor_user_id: userId }
    });
  }
}

async function slotTeamOccupantIds(tenantId: number, supervisorSlotId: number): Promise<number[]> {
  const slot = await prisma.workSlot.findFirst({
    where: { id: supervisorSlotId, tenant_id: tenantId, deleted_at: null },
    select: { supervisee_agent_slot_ids: true }
  });
  const teamIds = (slot?.supervisee_agent_slot_ids ?? []).filter(
    (id) => Number.isFinite(id) && id > 0
  );
  if (teamIds.length === 0) return [];
  const links = await prisma.slotUserLink.findMany({
    where: { tenant_id: tenantId, slot_id: { in: teamIds }, ended_at: null },
    select: { user_id: true }
  });
  return [...new Set(links.map((l) => l.user_id))];
}

/** Карточка доступа: подчинённые + команда рабочего места SVR. */
export async function loadAccessSupervisees(
  tenantId: number,
  userId: number
): Promise<AccessSuperviseeRow[]> {
  const supervisorSlotId = await supervisorSlotIdForUser(prisma, tenantId, userId);
  const teamUserIds =
    supervisorSlotId != null ? await slotTeamOccupantIds(tenantId, supervisorSlotId) : [];
  const rows = await prisma.user.findMany({
    where: {
      tenant_id: tenantId,
      OR: [
        { supervisor_user_id: userId },
        { staff_links_as_staff: { some: { user_id: userId, tenant_id: tenantId } } },
        ...(teamUserIds.length > 0 ? [{ id: { in: teamUserIds } }] : [])
      ]
    },
    select: superviseeSelect,
    orderBy: { name: "asc" },
    take: 500
  });
  if (supervisorSlotId == null) return rows;
  const agentIds = rows.filter((r) => r.role === "agent").map((r) => r.id);
  const slotted = await agentSlotIdsForUsers(prisma, tenantId, agentIds);
  return rows.filter((r) => r.role !== "agent" || slotted.has(r.id));
}
