import { Prisma } from "@prisma/client";
import {
  type AgentAssignmentPatch,
  type ClientAgentAssignmentApi,
  parseVisitWeekdaysJson
} from "./clients.types";
import { MAX_AGENT_ASSIGNMENT_SLOTS } from "./clients.helpers";
import { mergeAgentAssignmentPatches } from "./clients.agent-assignments.merge";

function visitWeekdaysToPrismaJson(days: number[]): Prisma.InputJsonValue {
  const clean = parseVisitWeekdaysJson(days);
  return clean as unknown as Prisma.InputJsonValue;
}

export function mapAgentAssignmentsToApi(
  rows: Array<{
    id?: number;
    slot: number;
    agent_id: number | null;
    visit_date: Date | null;
    expeditor_phone: string | null;
    visit_weekdays: unknown;
    expeditor_user_id: number | null;
    lock_type?: string;
    lock_reason?: string | null;
    auto_assign_status?: string;
    work_slot_id?: number | null;
    agent: {
      name: string;
      code: string | null;
      trade_direction: string | null;
      trade_direction_id: number | null;
    } | null;
    expeditor_user: { id: number; name: string } | null;
    work_slot?: { slot_code: string } | null;
  }>
): ClientAgentAssignmentApi[] {
  return rows.map((r) => ({
    id: r.id,
    slot: r.slot,
    agent_id: r.agent_id,
    agent_name: r.agent?.name ?? null,
    agent_code: r.agent?.code?.trim() ? r.agent.code.trim() : null,
    agent_trade_direction: r.agent?.trade_direction?.trim() ? r.agent.trade_direction.trim() : null,
    agent_trade_direction_id: r.agent?.trade_direction_id ?? null,
    visit_date: r.visit_date?.toISOString() ?? null,
    expeditor_phone: r.expeditor_phone,
    visit_weekdays: parseVisitWeekdaysJson(r.visit_weekdays),
    expeditor_user_id: r.expeditor_user_id,
    expeditor_name: r.expeditor_user?.name ?? null,
    lock_type: r.lock_type ?? "none",
    lock_reason: r.lock_reason ?? null,
    auto_assign_status: r.auto_assign_status ?? "assigned",
    work_slot_id: r.work_slot_id ?? null,
    work_slot_code: r.work_slot?.slot_code ?? null
  }));
}

export const agentAssignmentSelectFields = {
  id: true,
  slot: true,
  agent_id: true,
  visit_date: true,
  expeditor_phone: true,
  visit_weekdays: true,
  expeditor_user_id: true,
  lock_type: true,
  lock_reason: true,
  auto_assign_status: true,
  work_slot_id: true,
  agent: { select: { name: true, code: true, trade_direction: true, trade_direction_id: true } },
  expeditor_user: { select: { id: true, name: true } },
  work_slot: { select: { slot_code: true } }
} as const;

export function mergeAgentDisplayFromAssignments(
  legacyAgentId: number | null,
  legacyAgentName: string | null,
  legacyVisitIso: string | null,
  assignments: ClientAgentAssignmentApi[]
): { agent_id: number | null; agent_name: string | null; visit_date: string | null } {
  const s1 = assignments.find((a) => a.slot === 1);
  if (s1) {
    return {
      agent_id: s1.agent_id,
      agent_name: s1.agent_name,
      visit_date: s1.visit_date
    };
  }
  return {
    agent_id: legacyAgentId,
    agent_name: legacyAgentName,
    visit_date: legacyVisitIso
  };
}

type ReplaceClientAgentAssignmentsOptions = {
  /** Importda IDlar staff lookup bilan allaqachon tekshirilgan bo‘lsa, `user.findFirst` takrorini o‘chirish. */
  skipStaffDbValidation?: boolean;
  /**
   * true (import): qarzli agent/ekspeditor o‘zgarmaydi, qolgan o‘zgarishlar saqlanadi.
   * false/undefined (UI): qarz bo‘lsa `ASSIGNMENT_PERSON_HAS_DEBT` throw.
   */
  softPreserveDebtLockedStaff?: boolean;
  /** Faqat yuborilgan slot maydonlari o'zgaradi (`mergeAgentAssignmentPatches`). */
  merge?: boolean;
};

export type ReplaceAssignmentsResult = {
  debtBlocks: import("./clients.assignment-debt-guard").AssignmentDebtBlock[];
};

export async function replaceClientAgentAssignments(
  tx: Prisma.TransactionClient,
  tenantId: number,
  clientId: number,
  raw: AgentAssignmentPatch[],
  options?: ReplaceClientAgentAssignmentsOptions
): Promise<ReplaceAssignmentsResult> {
  const skipStaffDbValidation = options?.skipStaffDbValidation === true;
  const softDebt = options?.softPreserveDebtLockedStaff === true;
  const existingRows = await tx.clientAgentAssignment.findMany({
    where: { client_id: clientId },
    select: {
      slot: true,
      agent_id: true,
      visit_date: true,
      expeditor_phone: true,
      expeditor_user_id: true,
      visit_weekdays: true,
      lock_type: true,
      lock_reason: true,
      lock_set_by: true,
      auto_assign_status: true,
      work_slot_id: true
    }
  });
  const existingBySlot = new Map(existingRows.map((row) => [row.slot, row]));
  const merge = options?.merge === true;
  const bySlot = new Map<number, AgentAssignmentPatch>();
  for (const s of merge ? mergeAgentAssignmentPatches(existingRows, raw) : raw) {
    const slot = Math.floor(Number(s.slot));
    if (slot < 1 || slot > MAX_AGENT_ASSIGNMENT_SLOTS) {
      throw new Error("VALIDATION");
    }
    bySlot.set(slot, s);
  }
  const prevPersonBySlot = new Map(
    existingRows.map((r) => [
      r.slot,
      { agent_id: r.agent_id, expeditor_user_id: r.expeditor_user_id }
    ])
  );

  const rows: Array<{
    slot: number;
    agent_id: number | null;
    visit_date: Date | null;
    expeditor_phone: string | null;
    expeditor_user_id: number | null;
    visit_weekdays: Prisma.InputJsonValue;
    lock_type: string;
    lock_reason: string | null;
    lock_set_by: number | null;
    auto_assign_status: string;
    work_slot_id: number | null;
  }> = [];

  for (const slot of [...bySlot.keys()].sort((a, b) => a - b)) {
    const s = bySlot.get(slot)!;
    let agent_id: number | null = null;
    if (s.agent_id != null) {
      const uid = Math.floor(Number(s.agent_id));
      if (!Number.isFinite(uid) || uid < 1) {
        throw new Error("VALIDATION");
      }
      const keptAgent = merge && existingBySlot.get(slot)?.agent_id === uid;
      if (skipStaffDbValidation || keptAgent) {
        agent_id = uid;
      } else {
        const u = await tx.user.findFirst({
          where: { id: uid, tenant_id: tenantId, is_active: true }
        });
        if (!u) {
          throw new Error("AGENT_NOT_FOUND");
        }
        agent_id = uid;
      }
      /** Import ham UI: agent faol рабочее местоda bo‘lishi shart */
      if (!keptAgent) {
        const { assertAgentCanTakeNewWork } = await import("../work-slots/work-slots.agent-gate");
        await assertAgentCanTakeNewWork(tenantId, agent_id);
      }
    }

    let visit_date: Date | null = null;
    if (s.visit_date != null && String(s.visit_date).trim() !== "") {
      const d = new Date(s.visit_date as string);
      if (Number.isNaN(d.getTime())) {
        throw new Error("VALIDATION");
      }
      visit_date = d;
    }

    const expeditor_phone = s.expeditor_phone?.trim() || null;

    let expeditor_user_id: number | null = null;
    if (s.expeditor_user_id != null) {
      const eid = Math.floor(Number(s.expeditor_user_id));
      if (!Number.isFinite(eid) || eid < 1) {
        throw new Error("VALIDATION");
      }
      const keptExpeditor = merge && existingBySlot.get(slot)?.expeditor_user_id === eid;
      if (skipStaffDbValidation || keptExpeditor) {
        expeditor_user_id = eid;
      } else {
        const eu = await tx.user.findFirst({
          where: { id: eid, tenant_id: tenantId, is_active: true }
        });
        if (!eu) {
          throw new Error("EXPEDITOR_NOT_FOUND");
        }
        expeditor_user_id = eid;
      }
      if (!keptExpeditor) {
        const { assertExpeditorCanTakeNewWork } = await import("../work-slots/work-slots.expeditor-gate");
        await assertExpeditorCanTakeNewWork(tenantId, expeditor_user_id);
      }
    }

    const weekdaysJson = visitWeekdaysToPrismaJson(s.visit_weekdays ?? []);

    // Faqat bog‘langan jamoa saqlanadi (agent yoki dostavshik) — bo‘sh qatorlar axlat bo‘lmasin.
    const hasData = agent_id != null || expeditor_user_id != null;
    if (!hasData) continue;

    const prev = existingBySlot.get(slot);
    rows.push({
      slot,
      agent_id,
      visit_date,
      expeditor_phone,
      expeditor_user_id,
      visit_weekdays: weekdaysJson,
      lock_type: prev?.lock_type ?? "none",
      lock_reason: prev?.lock_reason ?? null,
      lock_set_by: prev?.lock_set_by ?? null,
      auto_assign_status: prev?.auto_assign_status ?? "assigned",
      work_slot_id: prev?.work_slot_id ?? null
    });
  }

  const { enforceAssignmentDebtLocks } = await import("./clients.assignment-debt-guard");
  const locked = await enforceAssignmentDebtLocks({
    tenantId,
    clientId,
    prevBySlot: prevPersonBySlot,
    nextRows: rows.map((r) => ({
      slot: r.slot,
      agent_id: r.agent_id,
      expeditor_user_id: r.expeditor_user_id
    })),
    tx
  });

  if (locked.blocks.length > 0 && !softDebt) {
    const err = new Error("ASSIGNMENT_PERSON_HAS_DEBT") as Error & {
      debtBlocks: typeof locked.blocks;
      debtMessage: string;
    };
    err.debtBlocks = locked.blocks;
    err.debtMessage = locked.blocks.map((b) => b.messageRu).join(" ");
    throw err;
  }

  /** Soft: qarzli xodimlarni saqlab, qolgan slotlarni yangilash */
  if (locked.blocks.length > 0) {
    const byNext = new Map(rows.map((r) => [r.slot, r]));
    for (const lockedRow of locked.rows) {
      const cur = byNext.get(lockedRow.slot);
      const prev = existingBySlot.get(lockedRow.slot);
      if (cur) {
        cur.agent_id = lockedRow.agent_id;
        cur.expeditor_user_id = lockedRow.expeditor_user_id;
      } else if (prev) {
        byNext.set(lockedRow.slot, {
          slot: lockedRow.slot,
          agent_id: lockedRow.agent_id,
          visit_date: prev.visit_date,
          expeditor_phone: prev.expeditor_phone,
          expeditor_user_id: lockedRow.expeditor_user_id,
          visit_weekdays: visitWeekdaysToPrismaJson(parseVisitWeekdaysJson(prev.visit_weekdays)),
          lock_type: prev.lock_type ?? "none",
          lock_reason: prev.lock_reason ?? null,
          lock_set_by: prev.lock_set_by ?? null,
          auto_assign_status: prev.auto_assign_status ?? "assigned",
          work_slot_id: prev.work_slot_id ?? null
        });
      }
    }
    rows.length = 0;
    rows.push(...[...byNext.values()].sort((a, b) => a.slot - b.slot));
  }

  /** Bitta yo‘nalish = bitta agent; bir xil agent bir klientda ikki yo‘nalishda bo‘lmasin. */
  const seenAgents = new Set<number>();
  for (const r of rows) {
    if (r.agent_id == null) continue;
    if (seenAgents.has(r.agent_id)) {
      throw new Error("DUPLICATE_AGENT_DIRECTION");
    }
    seenAgents.add(r.agent_id);
  }

  await tx.clientAgentAssignment.deleteMany({ where: { client_id: clientId } });
  if (rows.length > 0) {
    await tx.clientAgentAssignment.createMany({
      data: rows.map((r) => ({
        tenant_id: tenantId,
        client_id: clientId,
        slot: r.slot,
        agent_id: r.agent_id,
        visit_date: r.visit_date,
        expeditor_phone: r.expeditor_phone,
        expeditor_user_id: r.expeditor_user_id,
        visit_weekdays: r.visit_weekdays,
        lock_type: r.lock_type,
        lock_reason: r.lock_reason,
        lock_set_by: r.lock_set_by,
        auto_assign_status: r.auto_assign_status,
        work_slot_id: r.work_slot_id
      }))
    });
  }

  const s1 = rows.find((r) => r.slot === 1);
  await tx.client.update({
    where: { id: clientId },
    data: {
      agent_id: s1?.agent_id ?? null,
      visit_date: s1?.visit_date ?? null
    }
  });

  return { debtBlocks: locked.blocks };
}

export async function syncAssignmentSlotOneWithClientRow(
  tx: Prisma.TransactionClient,
  tenantId: number,
  clientId: number
): Promise<void> {
  const c = await tx.client.findUnique({
    where: { id: clientId },
    select: { agent_id: true, visit_date: true }
  });
  if (!c) return;

  const existing = await tx.clientAgentAssignment.findUnique({
    where: { client_id_slot: { client_id: clientId, slot: 1 } }
  });

  const hasLegacy = c.agent_id != null || c.visit_date != null;

  if (!hasLegacy) {
    if (existing) {
      await tx.clientAgentAssignment.delete({
        where: { client_id_slot: { client_id: clientId, slot: 1 } }
      });
    }
    return;
  }

  if (existing) {
    await tx.clientAgentAssignment.update({
      where: { client_id_slot: { client_id: clientId, slot: 1 } },
      data: {
        agent_id: c.agent_id,
        visit_date: c.visit_date
      }
    });
  } else {
    await tx.clientAgentAssignment.create({
      data: {
        tenant_id: tenantId,
        client_id: clientId,
        slot: 1,
        agent_id: c.agent_id,
        visit_date: c.visit_date,
        expeditor_phone: null,
        expeditor_user_id: null,
        visit_weekdays: []
      }
    });
  }
}
