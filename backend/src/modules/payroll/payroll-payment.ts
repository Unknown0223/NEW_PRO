import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { ymdInTimeZone } from "../../lib/workday-calendar";
import { loadTenantTimezone } from "../tenant-settings/tenant-timezone";

type Range = { from: Date; to: Date };

export type PaymentMonthCache = { fact: Map<number, number>; plan: Map<number, number> };

const agentFilter = (ids: number[] | null) =>
  ids
    ? Prisma.sql`AND COALESCE(p.ledger_agent_id, o.agent_id, c.agent_id) = ANY(${ids}::int[])`
    : Prisma.empty;

/**
 * Agentga yig'ilgan to'lovlar: tasdiqlangan, o'chirilmagan, `paid_at` (bo'lmasa `created_at`) oy ichida.
 * Agent — `COALESCE(ledger_agent_id, zakaz.agent_id, mijoz.agent_id)` (vedoma bilan bir xil).
 */
export async function loadMonthPaymentFacts(
  tenantId: number,
  range: Range,
  userIds: number[] | null
): Promise<Map<number, number>> {
  if (userIds && !userIds.length) return new Map();
  const rows = await prisma.$queryRaw<
    Array<{ agent_id: number; total: Prisma.Decimal | null }>
  >(Prisma.sql`
    SELECT COALESCE(p.ledger_agent_id, o.agent_id, c.agent_id) AS agent_id, SUM(p.amount) AS total
    FROM client_payments p
    LEFT JOIN orders o ON o.id = p.order_id AND o.tenant_id = ${tenantId}
    JOIN clients c ON c.id = p.client_id AND c.tenant_id = ${tenantId}
    WHERE p.tenant_id = ${tenantId}
      AND p.deleted_at IS NULL
      AND p.entry_kind = 'payment'
      AND p.workflow_status = 'confirmed'
      AND COALESCE(p.paid_at, p.created_at) >= ${range.from}
      AND COALESCE(p.paid_at, p.created_at) < ${range.to}
      AND COALESCE(p.ledger_agent_id, o.agent_id, c.agent_id) IS NOT NULL
      ${agentFilter(userIds)}
    GROUP BY 1`);
  return new Map(
    rows.map((r) => [Number(r.agent_id), Math.round(Number(r.total ?? 0) * 100) / 100])
  );
}

export async function loadMonthPaymentPlans(
  tenantId: number,
  year: number,
  month: number,
  userIds: number[] | null
): Promise<Map<number, number>> {
  if (userIds && !userIds.length) return new Map();
  const rows = await prisma.agentPaymentPlan.findMany({
    where: { tenant_id: tenantId, year, month, ...(userIds ? { user_id: { in: userIds } } : {}) },
    select: { user_id: true, amount: true }
  });
  return new Map(rows.map((r) => [r.user_id, Number(r.amount)]));
}

export async function loadPaymentMonthCache(
  tenantId: number,
  year: number,
  month: number,
  range: Range,
  userIds: number[] | null
): Promise<PaymentMonthCache> {
  const [fact, plan] = await Promise.all([
    loadMonthPaymentFacts(tenantId, range, userIds),
    loadMonthPaymentPlans(tenantId, year, month, userIds)
  ]);
  return { fact, plan };
}

type PaymentAgentAt = { agent_id: number; at: Date };

/** To'lov id'lari → agent va to'lov sanasi (oylikni eskirgan deb belgilash uchun). */
export async function paymentAgents(
  tenantId: number,
  paymentIds: number[]
): Promise<PaymentAgentAt[]> {
  if (!paymentIds.length) return [];
  const rows = await prisma.$queryRaw<Array<{ agent_id: number | null; at: Date }>>(Prisma.sql`
    SELECT DISTINCT COALESCE(p.ledger_agent_id, o.agent_id, c.agent_id) AS agent_id,
      COALESCE(p.paid_at, p.created_at) AS at
    FROM client_payments p
    LEFT JOIN orders o ON o.id = p.order_id AND o.tenant_id = ${tenantId}
    JOIN clients c ON c.id = p.client_id AND c.tenant_id = ${tenantId}
    WHERE p.tenant_id = ${tenantId} AND p.id = ANY(${paymentIds.slice(0, 500)}::int[])`);
  return rows
    .filter((r): r is PaymentAgentAt => r.agent_id != null)
    .map((r) => ({ agent_id: Number(r.agent_id), at: r.at }));
}

/** To'lov yaratildi/tasdiqlandi/o'zgardi → agent oyligi shu to'lov oyida eskirgan. Xatoni yutadi. */
export async function markPaymentAgentsDirty(
  tenantId: number,
  paymentIds: number[]
): Promise<void> {
  try {
    const rows = await paymentAgents(tenantId, paymentIds);
    if (!rows.length) return;
    const { markPayrollDirty } = await import("./payroll.dirty");
    const tz = await loadTenantTimezone(tenantId);
    const byMonth = new Map<string, { year: number; month: number; userIds: Set<number> }>();
    for (const r of rows) {
      const key = ymdInTimeZone(r.at, tz).slice(0, 7);
      const ym = { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) };
      const slot = byMonth.get(key) ?? { ...ym, userIds: new Set<number>() };
      slot.userIds.add(r.agent_id);
      byMonth.set(key, slot);
    }
    for (const s of byMonth.values()) {
      await markPayrollDirty(
        tenantId,
        { userIds: [...s.userIds], year: s.year, month: s.month },
        "payments"
      );
    }
  } catch {
    /* oylik nightly qayta hisobda baribir yangilanadi */
  }
}
