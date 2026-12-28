import { Prisma } from "@prisma/client";
import { prisma } from "../../../config/database";
import { snaps } from "../payroll.grid-month";

export type MonthRange = { from: Date; to: Date };

export type DeliveredOrderLineRow = {
  order_id: number;
  order_type: string;
  delivered_at: Date;
  client_id: number;
  client_code: string | null;
  agent_id: number | null;
  work_slot_id: number | null;
  warehouse_id: number | null;
  price_type: string | null;
  payment_method_ref: string | null;
  is_consignment: boolean;
  product_id: number;
  product_sku: string;
  category_name: string | null;
  total: Prisma.Decimal;
};

/** «РЕС» hisoboti uchun barcha kerakli jadvallarni parallel bitta paketda yuklash. */
export async function fetchResRawBundle(
  tenantId: number,
  year: number,
  month: number,
  range: MonthRange
) {
  const [
    users,
    slots,
    slotLinks,
    kpiGroups,
    kpiGroupProducts,
    kpiGroupAgents,
    plans,
    priorPlans,
    payrollItems,
    roleConfigs,
    empConfigs,
    gridSnaps,
    payrollRecords,
    clientAssigns,
    products,
    deliveredOrdersRaw,
    orphanReturnsRaw,
    paymentsRaw,
    okbRows,
    debtRowsRaw
  ] = await Promise.all([
    prisma.user.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        role: { in: ["agent", "supervisor", "expeditor"] }
      },
      select: {
        id: true,
        name: true,
        first_name: true,
        last_name: true,
        code: true,
        role: true,
        position: true,
        branch: true,
        trade_direction_id: true,
        supervisor_user_id: true,
        is_active: true,
        hired_at: true,
        dismissed_at: true,
        warehouse_id: true
      }
    }),
    prisma.workSlot.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        deleted_at: null,
        slot_type: { in: ["agent", "supervisor"] }
      },
      select: {
        id: true,
        slot_code: true,
        label: true,
        slot_type: true,
        branch_code: true,
        is_active: true,
        sort_order: true,
        supervisor_user_id: true,
        supervisee_agent_slot_ids: true,
        warehouse_id: true
      },
      orderBy: [{ sort_order: "asc" }, { slot_code: "asc" }]
    }),
    prisma.slotUserLink.findMany({
      where: {
        tenant_id: tenantId,
        slot: { is_active: true, deleted_at: null },
        user: { is_active: true },
        started_at: { lt: range.to },
        OR: [{ ended_at: null }, { ended_at: { gt: range.from } }]
      },
      select: { slot_id: true, user_id: true, started_at: true, ended_at: true },
      orderBy: { started_at: "desc" }
    }),
    prisma.kpiGroup.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, sort_order: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }]
    }),
    prisma.kpiGroupProduct.findMany({
      where: { kpi_group: { tenant_id: tenantId, is_active: true } },
      select: { kpi_group_id: true, product_id: true }
    }),
    prisma.kpiGroupAgent.findMany({
      where: { kpi_group: { tenant_id: tenantId, is_active: true } },
      select: { kpi_group_id: true, user_id: true, work_slot_id: true }
    }),
    prisma.salesKpiPlan.findMany({
      where: {
        tenant_id: tenantId,
        year,
        month,
        kpi_group: { is_active: true },
        trade_direction: { is_active: true }
      },
      select: {
        id: true,
        kpi_group_id: true,
        targets: { select: { user_id: true, work_slot_id: true, cost: true } }
      }
    }),
    prisma.salesKpiPlan.findMany({
      where: {
        tenant_id: tenantId,
        kpi_group: { is_active: true },
        trade_direction: { is_active: true },
        OR: [{ year: { lt: year } }, { year, month: { lt: month } }]
      },
      select: {
        id: true,
        year: true,
        month: true,
        kpi_group_id: true,
        targets: { select: { user_id: true, work_slot_id: true, cost: true } }
      }
    }),
    prisma.payrollItem.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, code: true }
    }),
    prisma.payrollRoleConfig.findMany({
      where: { tenant_id: tenantId },
      select: { role: true, base_amount: true, item_amounts: true }
    }),
    prisma.payrollEmployeeConfig.findMany({
      where: { tenant_id: tenantId },
      select: { user_id: true, base_amount: true, item_amounts: true }
    }),
    snaps(tenantId),
    prisma.payrollRecord.findMany({
      where: { tenant_id: tenantId, year, month },
      select: {
        user_id: true,
        lines: { select: { item_id: true, amount: true, source: true, is_manual_override: true } }
      }
    }),
    prisma.clientAgentAssignment.findMany({
      where: {
        tenant_id: tenantId,
        agent_id: { not: null },
        expeditor_user_id: { not: null },
        agent: { is: { is_active: true } },
        expeditor_user: { is: { is_active: true } }
      },
      select: { agent_id: true, expeditor_user_id: true },
      distinct: ["agent_id", "expeditor_user_id"]
    }),
    prisma.product.findMany({
      where: { tenant_id: tenantId, is_active: true, is_blocked: false, is_equipment: false },
      select: {
        id: true,
        sku: true,
        name: true,
        category: { select: { name: true } },
        product_group: { select: { name: true } }
      },
      orderBy: [{ sort_order: "asc" }, { sku: "asc" }]
    }),
    prisma.$queryRaw<DeliveredOrderLineRow[]>`
      WITH dl AS (
        SELECT l.order_id, MAX(l.created_at) AS delivered_at
        FROM order_status_logs l
        JOIN orders ox ON ox.id = l.order_id
        WHERE ox.tenant_id = ${tenantId}
          AND ox.order_type IN ('order', 'return', 'return_by_order')
          AND ox.status = 'delivered'
          AND l.to_status = 'delivered'
          AND l.superseded_at IS NULL
        GROUP BY l.order_id
      )
      SELECT o.id AS order_id, o.order_type,
        COALESCE(dl.delivered_at, o.updated_at) AS delivered_at,
        o.client_id, c.client_code,
        COALESCE(o.agent_id, c.agent_id) AS agent_id,
        o.work_slot_id, o.warehouse_id,
        o.price_type, o.payment_method_ref, o.is_consignment,
        oi.product_id, p.sku AS product_sku, pc.name AS category_name, oi.total
      FROM orders o
      LEFT JOIN dl ON dl.order_id = o.id
      JOIN clients c ON c.id = o.client_id AND c.merged_into_client_id IS NULL
      JOIN order_items oi ON oi.order_id = o.id AND oi.is_bonus = false
      JOIN products p ON p.id = oi.product_id
      LEFT JOIN product_categories pc ON pc.id = p.category_id
      WHERE o.tenant_id = ${tenantId}
        AND o.order_type IN ('order', 'return', 'return_by_order')
        AND o.status = 'delivered'
        AND COALESCE(dl.delivered_at, o.updated_at) >= ${range.from}
        AND COALESCE(dl.delivered_at, o.updated_at) < ${range.to}
      ORDER BY COALESCE(dl.delivered_at, o.updated_at) ASC, o.id ASC, oi.id ASC
    `,
    prisma.salesReturn.findMany({
      where: {
        tenant_id: tenantId,
        status: "posted",
        mirror_order_id: null,
        return_type: "partial",
        OR: [
          { accepted_at: { gte: range.from, lt: range.to } },
          { accepted_at: null, created_at: { gte: range.from, lt: range.to } }
        ]
      },
      select: {
        id: true,
        accepted_at: true,
        created_at: true,
        warehouse_id: true,
        order_id: true,
        refund_amount: true,
        client: { select: { id: true, client_code: true, agent_id: true } },
        order: {
          select: { agent_id: true, work_slot_id: true, price_type: true, payment_method_ref: true }
        },
        lines: {
          select: {
            product_id: true,
            qty: true,
            paid_qty: true,
            product: { select: { sku: true, category: { select: { name: true } } } }
          }
        }
      }
    }),
    prisma.payment.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        entry_kind: "payment",
        workflow_status: { notIn: ["rejected", "deleted"] },
        OR: [
          { paid_at: { gte: range.from, lt: range.to } },
          { paid_at: null, created_at: { gte: range.from, lt: range.to } }
        ]
      },
      select: {
        amount: true,
        payment_type: true,
        cash_desk_id: true,
        workflow_status: true,
        paid_at: true,
        created_at: true,
        ledger_agent_id: true,
        order: { select: { agent_id: true, warehouse_id: true } },
        client: { select: { agent_id: true, warehouse_id: true, region: true } }
      },
      orderBy: { created_at: "asc" }
    }),
    prisma.$queryRaw<Array<{ agent_id: number; cnt: bigint }>>`
      SELECT agent_id, COUNT(DISTINCT client_id)::bigint AS cnt FROM (
        SELECT c.agent_id, c.id AS client_id FROM clients c
        WHERE c.tenant_id = ${tenantId} AND c.is_active = true AND c.merged_into_client_id IS NULL AND c.agent_id IS NOT NULL
        UNION
        SELECT caa.agent_id, c.id AS client_id FROM clients c
        JOIN client_agent_assignments caa ON caa.client_id = c.id
        WHERE c.tenant_id = ${tenantId} AND c.is_active = true AND c.merged_into_client_id IS NULL AND caa.agent_id IS NOT NULL
      ) t GROUP BY agent_id
    `,
    prisma.$queryRaw<Array<{ agent_id: number | null; bal: Prisma.Decimal }>>`
      SELECT c.agent_id, SUM(cb.balance)::decimal(18,2) AS bal
      FROM client_balances cb
      JOIN clients c ON c.id = cb.client_id
      WHERE cb.tenant_id = ${tenantId} AND cb.balance < 0
        AND c.is_active = true AND c.merged_into_client_id IS NULL
      GROUP BY c.agent_id
    `
  ]);

  return {
    users,
    slots,
    slotLinks,
    kpiGroups,
    kpiGroupProducts,
    kpiGroupAgents,
    plans,
    priorPlans,
    payrollItems,
    roleConfigs,
    empConfigs,
    gridSnaps,
    payrollRecords,
    clientAssigns,
    products,
    deliveredOrdersRaw,
    orphanReturnsRaw,
    paymentsRaw,
    okbRows,
    debtRowsRaw
  };
}

export type ResRawBundle = Awaited<ReturnType<typeof fetchResRawBundle>>;
