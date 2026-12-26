import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendTenantAuditEvent, AuditEntityType } from "../../lib/tenant-audit";
import {
  ORDER_STATUSES_CONSIGNMENT_LIMIT_EXPOSURE,
  ORDER_STATUSES_OUTSTANDING_RECEIVABLE
} from "../orders/order-status";
import {
  orderMerchandiseNetReceivable,
  sqlOrderMerchandiseNetReceivable,
  type OrderMerchandiseRuleHint
} from "../orders/order-merchandise-net";

import type { AllocationMode, OpenAllocationOrderRow } from "./payment-allocations.types";
import {
  dueSortTime,
  getAllocatedForOrder,
  normalizeAllocationMode
} from "./payment-allocations.helpers";
import {
  allocationDirectionClause,
  type AllocationDirectionClause
} from "./payment-allocations.direction.pure";

function sqlDirectionFilter(clause: AllocationDirectionClause): Prisma.Sql {
  if (clause.mode === "any") return Prisma.empty;
  if (clause.mode === "null") return Prisma.sql`AND o.trade_direction_id IS NULL`;
  return Prisma.sql`AND o.trade_direction_id = ${clause.id}`;
}

function prismaDirectionWhere(
  clause: AllocationDirectionClause
): Prisma.IntNullableFilter | number | undefined {
  if (clause.mode === "any") return undefined;
  if (clause.mode === "null") return { equals: null };
  return clause.id;
}

export type AllocationCandidateOrder = {
  id: number;
  number: string;
  total_sum: Prisma.Decimal;
  /** To'lanadigan mahsulot summasi (skidka hisobga olingan). */
  merchandise_net: Prisma.Decimal;
  created_at: Date;
  consignment_due_date: Date | null;
  is_consignment: boolean;
  agent_id: number | null;
};


export async function listOpenOrdersForAllocation(
  tenantId: number,
  args: {
    client_id: number;
    agent_id?: number | null;
    mode?: AllocationMode;
    /** undefined = filtr yo‘q; null = Без направления; number = shu direction */
    trade_direction_id?: number | null;
  }
): Promise<OpenAllocationOrderRow[]> {
  const mode = normalizeAllocationMode(args.mode);
  const clientId = Number(args.client_id);
  if (!Number.isFinite(clientId) || clientId < 1) return [];
  const agentId =
    args.agent_id != null && Number.isFinite(args.agent_id) && args.agent_id > 0
      ? Number(args.agent_id)
      : null;
  const dirClause = allocationDirectionClause(args.trade_direction_id);

  const andMode =
    mode === "cash"
      ? Prisma.sql`AND COALESCE(o.is_consignment, false) = false`
      : mode === "consignment"
        ? Prisma.sql`AND o.is_consignment = true`
        : Prisma.empty;

  const andAgent =
    agentId != null ? Prisma.sql`AND o.agent_id = ${agentId}` : Prisma.empty;
  const andDirection = sqlDirectionFilter(dirClause);

  // Konsignatsiya: limit `new`…`delivered` ni band qiladi — to‘lov ham shu statuslarga yopilishi kerak.
  // Naqd / umumiy open-orders: klassik debitor — faqat delivered.
  const statusList =
    mode === "consignment"
      ? ORDER_STATUSES_CONSIGNMENT_LIMIT_EXPOSURE
      : ORDER_STATUSES_OUTSTANDING_RECEIVABLE;

  const rows = await prisma.$queryRaw<
    Array<{
      order_id: number;
      order_number: string;
      created_at: Date;
      consignment_due_date: Date | null;
      is_consignment: boolean;
      outstanding: Prisma.Decimal;
    }>
  >`
    WITH ord AS (
      SELECT o.id, o.number, o.created_at, o.consignment_due_date, o.is_consignment, o.total_sum
      FROM orders o
      WHERE o.tenant_id = ${tenantId}
        AND o.client_id = ${clientId}
        AND o.order_type = 'order'
        AND o.status IN (${Prisma.join([...statusList])})
        ${andMode}
        ${andAgent}
        ${andDirection}
    ),
    alloc AS (
      SELECT pa.order_id, SUM(pa.amount)::decimal(15,2) AS allocated
      FROM payment_allocations pa
      WHERE pa.tenant_id = ${tenantId}
        AND pa.order_id IN (SELECT id FROM ord)
      GROUP BY pa.order_id
    )
    SELECT
      o.id AS order_id,
      o.number AS order_number,
      o.created_at,
      o.consignment_due_date,
      COALESCE(o.is_consignment, false) AS is_consignment,
      GREATEST(${sqlOrderMerchandiseNetReceivable("o")} - COALESCE(a.allocated, 0), 0)::decimal(15,2) AS outstanding
    FROM ord o
    LEFT JOIN alloc a ON a.order_id = o.id
    WHERE GREATEST(${sqlOrderMerchandiseNetReceivable("o")} - COALESCE(a.allocated, 0), 0) > 0
    ORDER BY COALESCE(o.consignment_due_date, o.created_at) ASC, o.created_at ASC, o.id ASC
  `;

  return rows.map((r) => ({
    order_id: r.order_id,
    order_number: r.order_number,
    created_at: r.created_at.toISOString(),
    consignment_due_date: r.consignment_due_date?.toISOString() ?? null,
    is_consignment: r.is_consignment,
    outstanding: r.outstanding.toString()
  }));
}

export async function getCandidateOrdersForAllocation(
  tx: Prisma.TransactionClient,
  tenantId: number,
  args: {
    client_id: number;
    agent_id?: number | null;
    mode: AllocationMode;
    order_ids?: number[];
    /** undefined = filtr yo‘q; null = Без направления; number = shu direction */
    trade_direction_id?: number | null;
  }
): Promise<AllocationCandidateOrder[]> {
  const mode = normalizeAllocationMode(args.mode);
  const orderIds = (args.order_ids ?? []).filter((id) => Number.isFinite(id) && id > 0);
  // Explicit order_ids yoki consignment mode: limit band qilgan statuslar (new…delivered).
  // Aks holda (cash FIFO): faqat delivered debitor.
  const statusList =
    orderIds.length > 0 || mode === "consignment"
      ? ORDER_STATUSES_CONSIGNMENT_LIMIT_EXPOSURE
      : ORDER_STATUSES_OUTSTANDING_RECEIVABLE;
  const where: Prisma.OrderWhereInput = {
    tenant_id: tenantId,
    client_id: args.client_id,
    order_type: "order",
    status: { in: [...statusList] }
  };

  if (args.agent_id != null && Number.isFinite(args.agent_id) && args.agent_id > 0) {
    where.agent_id = args.agent_id;
  }
  if (mode === "cash") where.is_consignment = false;
  if (mode === "consignment") where.is_consignment = true;
  if (orderIds.length > 0) where.id = { in: orderIds };

  const dirWhere = prismaDirectionWhere(allocationDirectionClause(args.trade_direction_id));
  if (dirWhere !== undefined) {
    where.trade_direction_id = dirWhere;
  }

  const rows = await tx.order.findMany({
    where,
    select: {
      id: true,
      number: true,
      total_sum: true,
      discount_sum: true,
      applied_auto_bonus_rule_ids: true,
      created_at: true,
      consignment_due_date: true,
      is_consignment: true,
      agent_id: true
    }
  });

  const ruleIds = [...new Set(rows.flatMap((r) => r.applied_auto_bonus_rule_ids))];
  const ruleRows =
    ruleIds.length > 0
      ? await tx.bonusRule.findMany({
          where: { tenant_id: tenantId, id: { in: ruleIds } },
          select: { id: true, type: true, discount_pct: true }
        })
      : [];
  const rulesById = new Map<number, OrderMerchandiseRuleHint>(
    ruleRows.map((r) => [
      r.id,
      { type: r.type, discount_pct: r.discount_pct != null ? Number(r.discount_pct) : null }
    ])
  );

  const out: AllocationCandidateOrder[] = [];
  for (const row of rows) {
    const alreadyAllocatedToOrder = await getAllocatedForOrder(tx, tenantId, row.id);
    const merchandiseNet = orderMerchandiseNetReceivable(
      row.total_sum,
      row.discount_sum,
      row.applied_auto_bonus_rule_ids,
      rulesById
    );
    const orderRemaining = merchandiseNet.sub(alreadyAllocatedToOrder);
    if (orderRemaining.lte(0)) continue;
    out.push({ ...row, merchandise_net: merchandiseNet });
  }

  out.sort((a, b) => {
    const d = dueSortTime(a) - dueSortTime(b);
    if (d !== 0) return d;
    if (a.created_at.getTime() !== b.created_at.getTime()) {
      return a.created_at.getTime() - b.created_at.getTime();
    }
    return a.id - b.id;
  });

  if (orderIds.length > 0) {
    const rank = new Map<number, number>();
    orderIds.forEach((id, idx) => {
      if (!rank.has(id)) rank.set(id, idx);
    });
    out.sort((a, b) => {
      const ra = rank.get(a.id);
      const rb = rank.get(b.id);
      if (ra != null && rb != null) return ra - rb;
      if (ra != null) return -1;
      if (rb != null) return 1;
      return 0;
    });
  }

  return out;
}

/** Legacy (boshqa agent) buyurtmalar birinchi, keyin joriy agent — har guruh ichida FIFO. */
export function sortCandidatesLegacyFirst(
  orders: AllocationCandidateOrder[],
  currentAgentId: number | null | undefined
): AllocationCandidateOrder[] {
  const cur =
    currentAgentId != null && Number.isFinite(currentAgentId) && currentAgentId > 0
      ? Number(currentAgentId)
      : null;
  if (cur == null) return orders;

  const isCurrent = (o: AllocationCandidateOrder) => o.agent_id === cur;
  const fifoCmp = (a: AllocationCandidateOrder, b: AllocationCandidateOrder) => {
    const d = dueSortTime(a) - dueSortTime(b);
    if (d !== 0) return d;
    if (a.created_at.getTime() !== b.created_at.getTime()) {
      return a.created_at.getTime() - b.created_at.getTime();
    }
    return a.id - b.id;
  };

  const legacy = orders.filter((o) => !isCurrent(o)).sort(fifoCmp);
  const current = orders.filter((o) => isCurrent(o)).sort(fifoCmp);
  return [...legacy, ...current];
}
