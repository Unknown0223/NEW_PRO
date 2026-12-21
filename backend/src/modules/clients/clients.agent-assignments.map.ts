import {
  type ClientAgentAssignmentApi,
  parseVisitWeekdaysJson
} from "./clients.types";
import { tradeDirectionDisplayFromRef } from "../sales-directions/trade-direction-display.pure";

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
      trade_direction_row?: { code: string | null; name: string } | null;
    } | null;
    expeditor_user: { id: number; name: string } | null;
    work_slot?: { slot_code: string; label?: string | null } | null;
  }>
): ClientAgentAssignmentApi[] {
  return rows.map((r) => ({
    id: r.id,
    slot: r.slot,
    agent_id: r.agent_id,
    agent_name: r.agent?.name ?? null,
    agent_code: r.agent?.code?.trim() ? r.agent.code.trim() : null,
    agent_trade_direction: tradeDirectionDisplayFromRef(
      r.agent?.trade_direction_row,
      r.agent?.trade_direction ?? null
    ),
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
    work_slot_code: r.work_slot?.slot_code ?? null,
    work_slot_label: r.work_slot?.label?.trim() || null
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
  agent: {
    select: {
      name: true,
      code: true,
      trade_direction: true,
      trade_direction_id: true,
      trade_direction_row: { select: { name: true, code: true } }
    }
  },
  expeditor_user: { select: { id: true, name: true } },
  work_slot: { select: { slot_code: true, label: true } }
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
