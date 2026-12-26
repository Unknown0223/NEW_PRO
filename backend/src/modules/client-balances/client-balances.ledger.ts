import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { ORDER_STATUSES_OUTSTANDING_RECEIVABLE } from "../orders/order-status";
import {
  paymentTypesFromMethodEntries,
  resolveCurrencyEntries,
  resolvePaymentMethodEntries,
  resolvePaymentMethodRefToLabel,
  type PaymentMethodEntryDto
} from "../tenant-settings/finance-refs";

import {
  LARGE_CLIENT_IDS_CHUNK,
  PAYMENT_COUNTS_FOR_RECEIVABLE_NET,
  PAYMENT_NOT_RETURN_MIRROR
} from "./client-balances.constants";
import { SALESDOC_RETURN_NUMBER } from "../clients/imported-sale-return.pure";
import { sqlIntIdToNumber } from "./client-balances.payments.util";

export async function loadBalancesAsOf(
  tenantId: number,
  clientIds: number[],
  asOfEnd: Date
): Promise<Map<number, Prisma.Decimal>> {
  const out = new Map<number, Prisma.Decimal>();
  if (clientIds.length === 0) return out;
  const chunkSize = LARGE_CLIENT_IDS_CHUNK;
  for (let i = 0; i < clientIds.length; i += chunkSize) {
    const chunk = clientIds.slice(i, i + chunkSize);
    const rows = await prisma.$queryRaw<Array<{ client_id: number; bal: Prisma.Decimal | null }>>`
      SELECT cb.client_id,
        COALESCE(SUM(cbm.delta), 0)::decimal(15,2) AS bal
      FROM client_balances cb
      LEFT JOIN client_balance_movements cbm
        ON cbm.client_balance_id = cb.id AND cbm.created_at <= ${asOfEnd}
      WHERE cb.tenant_id = ${tenantId}
        AND cb.client_id IN (${Prisma.join(chunk)})
      GROUP BY cb.client_id
    `;
    for (const r of rows) {
      const cid = sqlIntIdToNumber(r.client_id);
      if (!Number.isFinite(cid)) continue;
      out.set(cid, r.bal ?? new Prisma.Decimal(0));
    }
  }
  return out;
}

export async function loadLastPaymentByClient(
  tenantId: number,
  clientIds: number[],
  asOfEnd: Date | null
): Promise<Map<number, Date>> {
  const out = new Map<number, Date>();
  if (clientIds.length === 0) return out;
  const chunkSize = LARGE_CLIENT_IDS_CHUNK;
  for (let i = 0; i < clientIds.length; i += chunkSize) {
    const chunk = clientIds.slice(i, i + chunkSize);
    const dateClause = asOfEnd
      ? Prisma.sql`AND COALESCE(paid_at, created_at) <= ${asOfEnd}`
      : Prisma.empty;
    const rows = await prisma.$queryRaw<Array<{ client_id: number; lp: Date | null }>>`
      SELECT client_id,
        MAX(COALESCE(paid_at, created_at)) AS lp
      FROM client_payments
      WHERE tenant_id = ${tenantId}
        AND entry_kind IN ('payment', 'refund')
        AND deleted_at IS NULL
        AND client_id IN (${Prisma.join(chunk)})
        ${dateClause}
      GROUP BY client_id
    `;
    for (const r of rows) {
      if (r.lp) {
        const cid = sqlIntIdToNumber(r.client_id);
        if (Number.isFinite(cid)) out.set(cid, r.lp);
      }
    }
  }
  return out;
}

export async function loadLastDeliveryByClient(
  tenantId: number,
  clientIds: number[],
  asOfEnd: Date | null = null
): Promise<Map<number, Date>> {
  const out = new Map<number, Date>();
  if (clientIds.length === 0) return out;
  const asOfClause = asOfEnd
    ? Prisma.sql`AND COALESCE(
        (SELECT MIN(sl.created_at) FROM order_status_logs sl
         WHERE sl.order_id = o.id AND sl.to_status IN (${Prisma.join([...ORDER_STATUSES_OUTSTANDING_RECEIVABLE])})),
        o.created_at
      ) <= ${asOfEnd}`
    : Prisma.empty;
  const chunkSize = LARGE_CLIENT_IDS_CHUNK;
  for (let i = 0; i < clientIds.length; i += chunkSize) {
    const chunk = clientIds.slice(i, i + chunkSize);
    const rows = await prisma.$queryRaw<Array<{ client_id: number; lu: Date | null }>>`
      SELECT o.client_id,
        MAX(COALESCE(
          (SELECT MIN(sl.created_at) FROM order_status_logs sl
           WHERE sl.order_id = o.id AND sl.to_status IN (${Prisma.join([...ORDER_STATUSES_OUTSTANDING_RECEIVABLE])})),
          o.created_at
        )) AS lu
      FROM orders o
      WHERE o.tenant_id = ${tenantId}
        AND o.status <> 'cancelled'
        AND o.order_type = 'order'
        AND o.client_id IN (${Prisma.join(chunk)})
        ${asOfClause}
      GROUP BY o.client_id
    `;
    for (const r of rows) {
      if (r.lu) {
        const cid = sqlIntIdToNumber(r.client_id);
        if (Number.isFinite(cid)) out.set(cid, r.lu);
      }
    }
  }
  return out;
}

/**
 * Mijoz kartasidagi «Общий» saldo: yetkazilgan zakazlar minus to‘lovlar
 * (taqsimot emas, kartadagi qatorlar yig‘indisi).
 */
export async function loadLedgerCardNetByClient(
  tenantId: number,
  clientIds: number[],
  asOfEnd: Date | null = null
): Promise<Map<number, Prisma.Decimal>> {
  const out = new Map<number, Prisma.Decimal>();
  if (clientIds.length === 0) return out;
  const wanted = new Set(clientIds);
  const asOfOrder = asOfEnd ? Prisma.sql`AND o.created_at <= ${asOfEnd}` : Prisma.empty;
  const asOfPay = asOfEnd
    ? Prisma.sql`AND COALESCE(p.paid_at, p.created_at) <= ${asOfEnd}`
    : Prisma.empty;
  const asOfReturn = asOfEnd
    ? Prisma.sql`AND COALESCE(sr.accepted_at, sr.created_at) <= ${asOfEnd}`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<Array<{ client_id: number; net: Prisma.Decimal }>>`
    SELECT client_id, SUM(pay - debt)::decimal(15,2) AS net
    FROM (
      SELECT o.client_id,
        o.total_sum AS debt,
        0::decimal(15,2) AS pay
      FROM orders o
      WHERE o.tenant_id = ${tenantId}
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        ${asOfOrder}
      UNION ALL
      SELECT p.client_id,
        CASE WHEN p.entry_kind = 'client_expense' THEN p.amount ELSE 0::decimal(15,2) END AS debt,
        CASE WHEN p.entry_kind IN ('payment', 'refund') THEN p.amount ELSE 0::decimal(15,2) END AS pay
      FROM client_payments p
      WHERE p.tenant_id = ${tenantId}
        AND p.deleted_at IS NULL
        ${PAYMENT_COUNTS_FOR_RECEIVABLE_NET}
        ${PAYMENT_NOT_RETURN_MIRROR}
        ${asOfPay}
      UNION ALL
      SELECT o.client_id,
        0::decimal(15,2) AS debt,
        o.total_sum AS pay
      FROM orders o
      WHERE o.tenant_id = ${tenantId}
        AND o.order_type IN ('return', 'return_by_order', 'partial_return')
        AND o.status IN ('delivered', 'returned')
        ${asOfOrder}
        AND COALESCE(o.total_sum, 0) > 0
        AND NOT (
          o.order_type = 'return'
          AND o.number ~ ${SALESDOC_RETURN_NUMBER}
        )
        AND NOT EXISTS (
          SELECT 1 FROM sales_returns sr
          WHERE sr.tenant_id = o.tenant_id
            AND sr.status = 'posted'
            AND COALESCE(sr.refund_amount, 0) > 0
            AND (sr.mirror_order_id = o.id OR sr.order_id = o.id)
        )
        AND NOT EXISTS (
          SELECT 1 FROM client_payments p
          WHERE p.tenant_id = o.tenant_id
            AND p.deleted_at IS NULL
            AND p.entry_kind = 'refund'
            AND p.order_id = o.id
        )
      UNION ALL
      SELECT sr.client_id,
        0::decimal(15,2) AS debt,
        sr.refund_amount AS pay
      FROM sales_returns sr
      WHERE sr.tenant_id = ${tenantId}
        AND sr.client_id IS NOT NULL
        AND sr.status = 'posted'
        ${asOfReturn}
        AND COALESCE(sr.refund_amount, 0) > 0
        AND NOT EXISTS (
          SELECT 1 FROM client_payments p
          WHERE p.tenant_id = sr.tenant_id
            AND p.client_id = sr.client_id
            AND p.deleted_at IS NULL
            AND p.entry_kind = 'refund'
            AND (
              p.note = ('Возврат · ' || sr.number)
              OR p.note = ('Vazvrat: ' || sr.number)
            )
        )
    ) u
    GROUP BY client_id
  `;
  for (const r of rows) {
    const cid = sqlIntIdToNumber(r.client_id);
    if (Number.isFinite(cid) && wanted.has(cid)) out.set(cid, r.net ?? new Prisma.Decimal(0));
  }
  return out;
}
