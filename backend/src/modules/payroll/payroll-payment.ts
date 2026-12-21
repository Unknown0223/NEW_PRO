import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";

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

/** To'lov id'lari → shu to'lovlar agentlari (oylikni eskirgan deb belgilash uchun). */
export async function paymentAgentIds(tenantId: number, paymentIds: number[]): Promise<number[]> {
  if (!paymentIds.length) return [];
  const rows = await prisma.$queryRaw<Array<{ agent_id: number | null }>>(Prisma.sql`
    SELECT DISTINCT COALESCE(p.ledger_agent_id, o.agent_id, c.agent_id) AS agent_id
    FROM client_payments p
    LEFT JOIN orders o ON o.id = p.order_id AND o.tenant_id = ${tenantId}
    JOIN clients c ON c.id = p.client_id AND c.tenant_id = ${tenantId}
    WHERE p.tenant_id = ${tenantId} AND p.id = ANY(${paymentIds.slice(0, 500)}::int[])`);
  return rows.map((r) => r.agent_id).filter((x): x is number => x != null);
}
