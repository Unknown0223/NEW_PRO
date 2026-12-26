import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import type { PlanningDirection, UserRow } from "./plans.setup.shared";
import { USER_SELECT } from "./plans.setup.shared";
import { userMatchesTradeDirection } from "./plans.setup.direction";

export type ActiveAgentSlot = {
  user_id: number;
  direction_id: number | null;
  supervisor_user_id: number | null;
  branch_code: string | null;
};

/** Faol agent ish o‘rinlari: user → slot. */
export async function loadActiveAgentSlots(
  tenantId: number,
  userIds: number[]
): Promise<Map<number, ActiveAgentSlot>> {
  if (userIds.length === 0) return new Map();
  const links = await prisma.slotUserLink.findMany({
    where: {
      tenant_id: tenantId,
      user_id: { in: userIds },
      ended_at: null,
      slot: { tenant_id: tenantId, is_active: true, deleted_at: null, slot_type: "agent" }
    },
    select: {
      user_id: true,
      slot: {
        select: {
          direction_id: true,
          supervisor_user_id: true,
          branch_code: true
        }
      }
    }
  });
  const map = new Map<number, ActiveAgentSlot>();
  for (const link of links) {
    map.set(link.user_id, {
      user_id: link.user_id,
      direction_id: link.slot.direction_id,
      supervisor_user_id: link.slot.supervisor_user_id,
      branch_code: link.slot.branch_code
    });
  }
  return map;
}

/** Yo‘nalishdagi faol agentlar: yo‘nalish mos yoki faol ish o‘rni bor. */
export async function findDirectionAgentsForPlanning(
  tenantId: number,
  direction: PlanningDirection
): Promise<UserRow[]> {
  const values = [direction.name, direction.code].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  );
  const or: Prisma.UserWhereInput[] = [{ trade_direction_id: direction.id }];
  if (values.length > 0) {
    or.push(...values.map((v) => ({ trade_direction: { equals: v, mode: "insensitive" as const } })));
  }
  or.push({
    slot_user_links: {
      some: {
        ended_at: null,
        slot: {
          tenant_id: tenantId,
          is_active: true,
          deleted_at: null,
          slot_type: "agent",
          direction_id: direction.id
        }
      }
    }
  });

  const rows = await prisma.user.findMany({
    where: {
      tenant_id: tenantId,
      is_active: true,
      role: "agent",
      OR: or
    },
    select: USER_SELECT,
    orderBy: [{ name: "asc" }, { login: "asc" }]
  });
  return rows;
}

export function agentFitsPlanningDirection(
  user: UserRow,
  direction: PlanningDirection,
  slot: ActiveAgentSlot | undefined
): boolean {
  if (userMatchesTradeDirection(user, direction)) return true;
  return slot?.direction_id === direction.id;
}

/** SVR reja daraxtiga kiradimi: faol supervayzer ish o‘rni bor. */
export function admitPlanningSupervisor(
  raw: UserRow,
  slot: ActiveAgentSlot | undefined
): UserRow | null {
  if (raw.role !== "supervisor") return raw;
  if (slot == null) return null;
  return raw;
}

/** Faol supervayzer ish o‘rinlari: user → slot. */
export async function loadActiveSupervisorSlots(
  tenantId: number,
  userIds: number[]
): Promise<Map<number, ActiveAgentSlot>> {
  if (userIds.length === 0) return new Map();
  const links = await prisma.slotUserLink.findMany({
    where: {
      tenant_id: tenantId,
      user_id: { in: userIds },
      ended_at: null,
      slot: { tenant_id: tenantId, is_active: true, deleted_at: null, slot_type: "supervisor" }
    },
    select: {
      user_id: true,
      slot: {
        select: {
          direction_id: true,
          supervisor_user_id: true,
          branch_code: true
        }
      }
    }
  });
  const map = new Map<number, ActiveAgentSlot>();
  for (const link of links) {
    map.set(link.user_id, {
      user_id: link.user_id,
      direction_id: link.slot.direction_id,
      supervisor_user_id: link.slot.supervisor_user_id,
      branch_code: link.slot.branch_code
    });
  }
  return map;
}

/** Reja daraxtiga kiradimi: faol agent ish o‘rni bor, va yo‘nalish mos. */
export function admitPlanningAgent(
  raw: UserRow,
  slot: ActiveAgentSlot | undefined,
  direction: PlanningDirection,
  fromKpiGroup: boolean
): UserRow | null {
  if (slot == null) return null;
  const user = withSlotSupervisor(raw, slot);
  if (!fromKpiGroup && !agentFitsPlanningDirection(user, direction, slot)) return null;
  return user;
}

/** User SVR bo‘sh bo‘lsa, ish o‘rnidagi SVR ni oladi. Filial bo‘sh bo‘lsa, slot filialini oladi. */
export function withSlotSupervisor(user: UserRow, slot: ActiveAgentSlot | undefined): UserRow {
  let next = user;
  if (next.supervisor_user_id == null && slot?.supervisor_user_id != null) {
    next = { ...next, supervisor_user_id: slot.supervisor_user_id };
  }
  if (!(next.branch ?? "").trim() && slot?.branch_code?.trim()) {
    next = { ...next, branch: slot.branch_code.trim() };
  }
  return next;
}
