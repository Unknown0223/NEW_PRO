import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../../config/database";
import { ensureAnyPermission } from "../access/ensure-any-permission";
import type { ConsignmentAgentRow } from "./consignment.service";

const CONSIGNMENT_TOGGLE_PERMISSION = "staff.konsignatsiya.status";
const CONSIGNMENT_LIMIT_PERMISSION = "staff.konsignatsiya.update";

function limitNumber(v: unknown): number | null {
  if (v == null || String(v).trim() === "") return null;
  const n = Number(String(v));
  return Number.isFinite(n) ? n : null;
}

/** Faqat faol ish o‘rinlari — eski worker xotirasida servis filtri qolmasa ham. */
export async function retainOnlyActiveConsignmentRows(
  tenantId: number,
  rows: ConsignmentAgentRow[]
): Promise<ConsignmentAgentRow[]> {
  if (rows.length === 0) return rows;
  const slotIds = rows.map((r) => r.slot_id).filter((id) => id > 0);
  if (slotIds.length === 0) return [];
  const activeSlotIds = new Set(
    (
      await prisma.workSlot.findMany({
        where: {
          tenant_id: tenantId,
          slot_type: "agent",
          is_active: true,
          deleted_at: null,
          id: { in: slotIds }
        },
        select: { id: true }
      })
    ).map((s) => s.id)
  );
  return rows.filter((r) => activeSlotIds.has(r.slot_id));
}

/** Konsignatsiyani yoqish/o'chirish va limit — alohida ruxsatlar. */
export async function ensureConsignmentRowPermissions(
  request: FastifyRequest,
  reply: FastifyReply,
  tenantId: number,
  rows: Array<{
    slot_id?: number;
    user_id?: number;
    consignment: boolean;
    consignment_limit_amount: string | null;
    consignment_ignore_previous_months_debt: boolean;
  }>
): Promise<boolean> {
  const slotIds = rows.map((r) => r.slot_id).filter((id): id is number => id != null && id > 0);
  const userIds = rows.map((r) => r.user_id).filter((id): id is number => id != null && id > 0);
  const slots = slotIds.length
    ? await prisma.workSlot.findMany({
        where: { tenant_id: tenantId, id: { in: slotIds } },
        select: {
          id: true,
          consignment: true,
          consignment_limit_amount: true,
          consignment_ignore_previous_months_debt: true
        }
      })
    : [];
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { tenant_id: tenantId, id: { in: userIds } },
        select: {
          id: true,
          consignment: true,
          consignment_limit_amount: true,
          consignment_ignore_previous_months_debt: true
        }
      })
    : [];
  const bySlot = new Map(slots.map((s) => [s.id, s]));
  const byUser = new Map(users.map((u) => [u.id, u]));
  let toggles = false;
  let limits = false;
  for (const row of rows) {
    const cur =
      (row.slot_id != null ? bySlot.get(row.slot_id) : undefined) ??
      (row.user_id != null ? byUser.get(row.user_id) : undefined);
    if (!cur) continue;
    if (cur.consignment !== row.consignment) toggles = true;
    if (limitNumber(cur.consignment_limit_amount) !== limitNumber(row.consignment_limit_amount))
      limits = true;
    if (
      row.consignment &&
      cur.consignment &&
      cur.consignment_ignore_previous_months_debt !== row.consignment_ignore_previous_months_debt
    ) {
      limits = true;
    }
  }
  if (toggles && !(await ensureAnyPermission(request, reply, [CONSIGNMENT_TOGGLE_PERMISSION])))
    return false;
  if (limits && !(await ensureAnyPermission(request, reply, [CONSIGNMENT_LIMIT_PERMISSION])))
    return false;
  return true;
}
