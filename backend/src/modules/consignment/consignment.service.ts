import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendTenantAuditEvent, AuditEntityType } from "../../lib/tenant-audit";
import { ORDER_STATUSES_CONSIGNMENT_LIMIT_EXPOSURE } from "../orders/order-status";
import {
  parseConsignmentCloseSchedule,
  patchConsignmentSettings,
  validateConsignmentCloseSchedule,
  type ConsignmentCloseSchedule
} from "./consignment-settings";
import {
  reconcileTenantConsignmentMonthClosures,
  reconcileTenantCurrentAndPreviousClosures
} from "./consignment-month-closure.service";
import { notifyConsignmentChanges, snapshotAgentConsignment } from "./consignment.notify";
import { listConsignmentWorkplaceRows } from "./consignment-slot-list";
import {
  resolveConsignmentSlotPatchTarget,
  writeConsignmentToSlotAndOccupant
} from "./consignment-slot-patch";

export type ConsignmentOutstandingOptions = {
  ignorePreviousMonthsDebt: boolean;
  /** UTC: hisobot oyi 1-kuni 00:00 */
  monthStartsAt: Date;
  /** Tahrirda: shu zakazni outstandingdan chiqarib, yangi summa bilan proyeksiya */
  excludeOrderId?: number;
};

/** `YYYY-MM` yoki bo‘sh — joriy oy */
export function parseYearMonth(raw: string | undefined): { year: number; month: number } {
  const t = raw?.trim();
  if (t && /^\d{4}-\d{2}$/.test(t)) {
    const [ys, ms] = t.split("-");
    const year = Number(ys);
    const month = Number(ms);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) return { year, month };
  }
  const d = new Date();
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

export function utcMonthStart(year: number, month: number): Date {
  return new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
}

/**
 * Agent konsignatsiya limiti uchun band summa (to‘lanmagan).
 * `new`…`delivered` — hisobga kiradi; `cancelled` / `returned` — yo‘q.
 * To‘lov / allocation (confirmed, void emas) bo‘yicha qarz kamaysa — band summa
 * ham kamayadi → limit qaytadi.
 * Debitor «Балансы по консигнации» (faqat delivered) dan alohida.
 */
export async function computeAgentConsignmentOutstanding(
  db: Prisma.TransactionClient | typeof prisma,
  tenantId: number,
  agentId: number,
  opts: ConsignmentOutstandingOptions
): Promise<Prisma.Decimal> {
  const orders = await db.order.findMany({
    where: {
      tenant_id: tenantId,
      agent_id: agentId,
      is_consignment: true,
      order_type: "order",
      status: { in: [...ORDER_STATUSES_CONSIGNMENT_LIMIT_EXPOSURE] },
      ...(opts.excludeOrderId != null ? { id: { not: opts.excludeOrderId } } : {})
    },
    select: { id: true, total_sum: true, created_at: true }
  });

  const filtered = orders.filter((o) => {
    if (!opts.ignorePreviousMonthsDebt) return true;
    return o.created_at >= opts.monthStartsAt;
  });

  if (filtered.length === 0) return new Prisma.Decimal(0);

  const ids = filtered.map((o) => o.id);
  const totalById = new Map(filtered.map((o) => [o.id, o.total_sum]));

  // PaymentAllocation da `payment` relation yo‘q — confirmed to‘lovlarni alohida filterlaymiz.
  const allocRows = await db.paymentAllocation.findMany({
    where: { tenant_id: tenantId, order_id: { in: ids } },
    select: { order_id: true, payment_id: true, amount: true }
  });
  const allocPaymentIds = [...new Set(allocRows.map((r) => r.payment_id))];
  const confirmedAllocPayIds = new Set<number>();
  if (allocPaymentIds.length > 0) {
    const confirmedPays = await db.payment.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: allocPaymentIds },
        deleted_at: null,
        workflow_status: "confirmed",
        entry_kind: { in: ["payment", "discount_settlement"] }
      },
      select: { id: true }
    });
    for (const p of confirmedPays) confirmedAllocPayIds.add(p.id);
  }
  const allocMap = new Map<number, Prisma.Decimal>();
  for (const row of allocRows) {
    if (!confirmedAllocPayIds.has(row.payment_id)) continue;
    const prev = allocMap.get(row.order_id) ?? new Prisma.Decimal(0);
    allocMap.set(row.order_id, prev.add(row.amount));
  }

  const payGroups = await db.payment.groupBy({
    by: ["order_id"],
    where: {
      tenant_id: tenantId,
      order_id: { in: ids },
      entry_kind: { in: ["payment", "discount_settlement"] },
      workflow_status: "confirmed",
      deleted_at: null
    },
    _sum: { amount: true }
  });
  const payMap = new Map<number, Prisma.Decimal>();
  for (const g of payGroups) {
    if (g.order_id != null) {
      payMap.set(g.order_id, g._sum.amount ?? new Prisma.Decimal(0));
    }
  }

  let outstanding = new Prisma.Decimal(0);
  for (const oid of ids) {
    const total = totalById.get(oid) ?? new Prisma.Decimal(0);
    const alloc = allocMap.get(oid) ?? new Prisma.Decimal(0);
    const direct = payMap.get(oid) ?? new Prisma.Decimal(0);
    // Allocation bo‘lsa u asosiy; aks holda order_id li to‘lov.
    // Ikkisi ham bo‘lsa — kattaroqini olamiz (qisman allocation + to‘g‘ridan to‘lov).
    const paid = alloc.gt(direct) ? alloc : direct;
    const unpaid = total.sub(paid);
    if (unpaid.gt(0)) outstanding = outstanding.add(unpaid);
  }
  return outstanding;
}

export type ConsignmentAgentRow = {
  id: number;
  slot_id: number;
  user_id: number | null;
  code: string | null;
  work_slot_code: string | null;
  name: string;
  is_active: boolean;
  consignment: boolean;
  consignment_limit_amount: string | null;
  consignment_ignore_previous_months_debt: boolean;
  consignment_updated_at: string | null;
  /** Oy yopilgan sana (tenant `month_close_day` bo‘yicha avtomatik) */
  consignment_period_closed_at: string | null;
  /** Shu oy konsignatsiya qarzi to‘liq yopilgan sana (yopilishdan keyin avtomatik) */
  consignment_debt_cleared_at: string | null;
  consignment_close_day: number;
  consignment_close_hour: number;
  consignment_close_minute: number;
  supervisor_user_id: number | null;
  supervisor_name: string | null;
  outstanding_debt: string;
  remaining_limit: string | null;
};

export type ConsignmentListMeta = {
  month_close_day: number;
  month_close_hour: number;
  month_close_minute: number;
};

export type ConsignmentSettings = {
  month_close_day: number;
  month_close_hour: number;
  month_close_minute: number;
};

export type ListConsignmentAgentsQuery = {
  year_month?: string;
  trade_direction_id?: number;
  supervisor_user_id?: number;
  /** `true` — faqat `supervisor_user_id === null` agentlar */
  agents_without_supervisor?: boolean;
  consignment?: "all" | "yes" | "no";
  search?: string;
  /** `true` — yopilish sanalarini sinxronlash (sekin; «Обновить» uchun) */
  sync_closures?: boolean;
};

function toConsignmentSettings(schedule: ConsignmentCloseSchedule): ConsignmentSettings {
  return {
    month_close_day: schedule.day,
    month_close_hour: schedule.hour,
    month_close_minute: schedule.minute
  };
}

export async function getConsignmentSettings(tenantId: number): Promise<ConsignmentSettings> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  return toConsignmentSettings(parseConsignmentCloseSchedule(tenant?.settings));
}

/** Global yopilish vaqti — tenant + barcha agentlar + barcha ish o‘rinlari. */
export async function patchConsignmentSettingsForTenant(
  tenantId: number,
  input: { month_close_day: number; month_close_hour?: number; month_close_minute?: number },
  actorUserId: number | null
): Promise<ConsignmentSettings> {
  const schedule = validateConsignmentCloseSchedule({
    day: input.month_close_day,
    hour: input.month_close_hour ?? 0,
    minute: input.month_close_minute ?? 0
  });
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  if (!tenant) throw new Error("TENANT_NOT_FOUND");

  const now = new Date();
  await prisma.$transaction([
    prisma.tenant.update({
      where: { id: tenantId },
      data: { settings: patchConsignmentSettings(tenant.settings, schedule) }
    }),
    prisma.user.updateMany({
      where: { tenant_id: tenantId, role: "agent" },
      data: {
        consignment_close_day: schedule.day,
        consignment_close_hour: schedule.hour,
        consignment_close_minute: schedule.minute,
        consignment_updated_at: now
      }
    }),
    prisma.workSlot.updateMany({
      where: { tenant_id: tenantId },
      data: {
        consignment_close_day: schedule.day,
        consignment_close_hour: schedule.hour,
        consignment_close_minute: schedule.minute
      }
    })
  ]);

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: AuditEntityType.tenant_settings,
    entityId: tenantId,
    action: "consignment.settings.update",
    payload: {
      month_close_day: schedule.day,
      month_close_hour: schedule.hour,
      month_close_minute: schedule.minute
    }
  });

  try {
    await reconcileTenantCurrentAndPreviousClosures(tenantId);
  } catch (err) {
    console.error("[consignment] reconcile after settings patch failed:", err);
  }

  return toConsignmentSettings(schedule);
}

export async function listConsignmentAgents(
  tenantId: number,
  q: ListConsignmentAgentsQuery,
  actor?: { userId: number | null; role: string }
): Promise<{ data: ConsignmentAgentRow[]; meta: ConsignmentListMeta }> {
  const { year, month } = parseYearMonth(q.year_month);
  const yearMonth = `${year}-${String(month).padStart(2, "0")}`;
  const monthStartsAt = utcMonthStart(year, month);

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  const tenantSettings = tenant?.settings;
  const settings = toConsignmentSettings(parseConsignmentCloseSchedule(tenantSettings));
  if (q.sync_closures) {
    try {
      await reconcileTenantConsignmentMonthClosures(tenantId, yearMonth);
    } catch (err) {
      console.error("[consignment] sync_closures failed:", err);
    }
  }

  const rows = await listConsignmentWorkplaceRows(tenantId, q, actor, monthStartsAt, year, month);

  return {
    data: rows,
    meta: {
      month_close_day: settings.month_close_day,
      month_close_hour: settings.month_close_hour,
      month_close_minute: settings.month_close_minute
    }
  };
}

export type BulkPatchConsignmentInput = {
  user_ids: number[];
  consignment?: boolean;
  consignment_limit_amount?: string | null;
  consignment_ignore_previous_months_debt?: boolean;
};

/** Konsignatsiya patchini faol ishchi o‘rniga yozadi (manba — Consigment sahifa). */
export async function mirrorConsignmentPatchToActiveSlot(
  tx: Prisma.TransactionClient,
  tenantId: number,
  userId: number,
  patch: {
    consignment?: boolean;
    consignment_limit_amount?: Prisma.Decimal | null;
    consignment_ignore_previous_months_debt?: boolean;
  }
): Promise<void> {
  const link = await tx.slotUserLink.findFirst({
    where: { user_id: userId, ended_at: null, slot: { tenant_id: tenantId } },
    select: { slot_id: true }
  });
  if (!link) throw new Error("NO_WORKPLACE");
  const data: Prisma.WorkSlotUpdateInput = {};
  if (patch.consignment !== undefined) data.consignment = patch.consignment;
  if (patch.consignment_limit_amount !== undefined) {
    data.consignment_limit_amount = patch.consignment_limit_amount;
  }
  if (patch.consignment_ignore_previous_months_debt !== undefined) {
    data.consignment_ignore_previous_months_debt = patch.consignment_ignore_previous_months_debt;
  }
  if (Object.keys(data).length === 0) return;
  await tx.workSlot.update({ where: { id: link.slot_id }, data });
}

export async function bulkPatchConsignmentAgents(
  tenantId: number,
  input: BulkPatchConsignmentInput,
  actorUserId: number | null
): Promise<{ updated: number }> {
  const ids = [...new Set(input.user_ids.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) throw new Error("EMPTY_IDS");
  if (ids.length > 500) throw new Error("TOO_MANY_IDS");

  const data: Prisma.UserUpdateManyMutationInput = {
    consignment_updated_at: new Date()
  };
  if (input.consignment !== undefined) data.consignment = input.consignment;
  if (input.consignment_ignore_previous_months_debt !== undefined) {
    data.consignment_ignore_previous_months_debt = input.consignment_ignore_previous_months_debt;
  }
  let limitAmt: Prisma.Decimal | null | undefined;
  if (input.consignment_limit_amount !== undefined) {
    if (
      input.consignment_limit_amount == null ||
      String(input.consignment_limit_amount).trim() === ""
    ) {
      data.consignment_limit_amount = null;
      data.consignment_ignore_previous_months_debt = false;
      limitAmt = null;
    } else {
      const d = new Prisma.Decimal(input.consignment_limit_amount);
      if (d.lt(0)) throw new Error("BAD_LIMIT");
      data.consignment_limit_amount = d;
      limitAmt = d;
    }
  }

  const hasField =
    input.consignment !== undefined ||
    input.consignment_limit_amount !== undefined ||
    input.consignment_ignore_previous_months_debt !== undefined;
  if (!hasField) throw new Error("EMPTY_PATCH");

  const before = await snapshotAgentConsignment(tenantId, ids);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    for (const userId of ids) {
      const target = await resolveConsignmentSlotPatchTarget(tenantId, { user_id: userId });
      await writeConsignmentToSlotAndOccupant(tx, tenantId, target, {
        consignment: input.consignment,
        consignment_limit_amount: limitAmt,
        consignment_ignore_previous_months_debt:
          input.consignment_limit_amount !== undefined && limitAmt == null
            ? false
            : input.consignment_ignore_previous_months_debt,
        consignment_updated_at: now
      });
    }
  });

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: AuditEntityType.user,
    entityId: 0,
    action: "bulk.consignation",
    payload: {
      user_ids: ids,
      keys: Object.keys(data).filter((k) => k !== "consignment_updated_at")
    }
  });
  void notifyConsignmentChanges(tenantId, before, actorUserId);

  return { updated: ids.length };
}

export type ConsignmentAgentRowPatch = {
  slot_id?: number;
  user_id?: number;
  consignment: boolean;
  consignment_limit_amount: string | null;
  consignment_ignore_previous_months_debt: boolean;
};

/**
 * Bir nechta agent uchun konsignatsiya sozlamalarini bitta tranzaksiyada yangilash
 * (har qator uchun alohida HTTP o‘rniga bitta so‘rov).
 */
export async function bulkPatchConsignmentAgentRows(
  tenantId: number,
  rows: ConsignmentAgentRowPatch[],
  actorUserId: number | null
): Promise<{ updated: number }> {
  const seen = new Set<string>();
  const cleaned: ConsignmentAgentRowPatch[] = [];
  for (const r of rows) {
    const slotId = Number.isInteger(r.slot_id) && (r.slot_id ?? 0) > 0 ? r.slot_id! : 0;
    const userId = Number.isInteger(r.user_id) && (r.user_id ?? 0) > 0 ? r.user_id! : 0;
    if (slotId <= 0 && userId <= 0) continue;
    const key = slotId > 0 ? `s:${slotId}` : `u:${userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(r);
  }
  if (cleaned.length === 0) throw new Error("EMPTY_ROWS");
  if (cleaned.length > 500) throw new Error("TOO_MANY_ROWS");

  const now = new Date();
  const targets: Array<{ slotId: number; userId: number | null }> = [];
  for (const row of cleaned) {
    targets.push(await resolveConsignmentSlotPatchTarget(tenantId, row));
  }
  const occupantIds = targets.map((t) => t.userId).filter((id): id is number => id != null);

  const before = await snapshotAgentConsignment(tenantId, occupantIds);
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < cleaned.length; i++) {
      const row = cleaned[i]!;
      const target = targets[i]!;
      let limitAmt: Prisma.Decimal | null = null;
      if (
        row.consignment_limit_amount != null &&
        String(row.consignment_limit_amount).trim() !== ""
      ) {
        const d = new Prisma.Decimal(row.consignment_limit_amount);
        if (d.lt(0)) throw new Error("BAD_LIMIT");
        limitAmt = d;
      }
      const ignoreDebt =
        limitAmt == null || !row.consignment ? false : row.consignment_ignore_previous_months_debt;

      await writeConsignmentToSlotAndOccupant(tx, tenantId, target, {
        consignment: row.consignment,
        consignment_limit_amount: limitAmt,
        consignment_ignore_previous_months_debt: ignoreDebt,
        consignment_updated_at: now
      });
    }
  });

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: AuditEntityType.user,
    entityId: 0,
    action: "bulk.consignation_rows",
    payload: {
      user_ids: occupantIds,
      slot_ids: targets.map((t) => t.slotId),
      count: cleaned.length
    }
  });
  void notifyConsignmentChanges(tenantId, before, actorUserId);

  return { updated: cleaned.length };
}
