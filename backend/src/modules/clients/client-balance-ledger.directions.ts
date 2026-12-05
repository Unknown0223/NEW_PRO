import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { ORDER_STATUSES_OUTSTANDING_RECEIVABLE } from "../orders/order-status";
import {
  PAYMENT_COUNTS_FOR_RECEIVABLE_NET,
  PAYMENT_NOT_RETURN_MIRROR
} from "../client-balances/client-balances.constants";
import { buildLedgerDirectionCardsFromParts } from "./client-balance-ledger.directions.pure";
import type { DirectionBalanceCard } from "./client-balance-ledger.types";

export async function buildLedgerDirectionCards(
  tenantId: number,
  clientId: number
): Promise<{ direction_cards: DirectionBalanceCard[] }> {
  const receivableStatuses = [...ORDER_STATUSES_OUTSTANDING_RECEIVABLE];

  const [directionKeys, debts, payments] = await Promise.all([
    prisma.$queryRaw<Array<{ trade_direction_id: number | null; direction_name: string | null }>>`
      WITH src AS (
        SELECT o.trade_direction_id AS trade_direction_id, td.name AS direction_name
        FROM orders o
        LEFT JOIN trade_directions td
          ON td.id = o.trade_direction_id AND td.tenant_id = ${tenantId}
        WHERE o.tenant_id = ${tenantId}
          AND o.client_id = ${clientId}
          AND o.status IN (${Prisma.join(receivableStatuses)})
          AND o.order_type = 'order'
        UNION ALL
        SELECT p.trade_direction_id, td.name
        FROM client_payments p
        LEFT JOIN trade_directions td
          ON td.id = p.trade_direction_id AND td.tenant_id = ${tenantId}
        WHERE p.client_id = ${clientId}
          AND p.tenant_id = ${tenantId}
          AND p.deleted_at IS NULL
          ${PAYMENT_COUNTS_FOR_RECEIVABLE_NET}
          ${PAYMENT_NOT_RETURN_MIRROR}
      )
      SELECT trade_direction_id,
        MAX(NULLIF(TRIM(direction_name), '')) AS direction_name
      FROM src
      GROUP BY trade_direction_id
    `,
    prisma.$queryRaw<Array<{ trade_direction_id: number | null; amount: Prisma.Decimal }>>`
      SELECT o.trade_direction_id,
        SUM(GREATEST(o.total_sum - COALESCE(al.sum_amt, 0), 0))::decimal(15,2) AS amount
      FROM orders o
      LEFT JOIN (
        SELECT pa.order_id, SUM(pa.amount)::decimal(15,2) AS sum_amt
        FROM payment_allocations pa
        WHERE pa.tenant_id = ${tenantId}
        GROUP BY pa.order_id
      ) al ON al.order_id = o.id
      WHERE o.tenant_id = ${tenantId}
        AND o.client_id = ${clientId}
        AND o.status IN (${Prisma.join(receivableStatuses)})
        AND o.order_type = 'order'
        AND GREATEST(o.total_sum - COALESCE(al.sum_amt, 0), 0) > 0
      GROUP BY o.trade_direction_id
    `,
    prisma.$queryRaw<
      Array<{ trade_direction_id: number | null; pay_amt: Prisma.Decimal; expense_amt: Prisma.Decimal }>
    >`
      SELECT p.trade_direction_id,
        SUM(CASE WHEN p.entry_kind = 'client_expense' THEN 0 ELSE p.amount END)::decimal(15,2) AS pay_amt,
        SUM(CASE WHEN p.entry_kind = 'client_expense' THEN p.amount ELSE 0 END)::decimal(15,2) AS expense_amt
      FROM client_payments p
      WHERE p.tenant_id = ${tenantId}
        AND p.client_id = ${clientId}
        AND p.deleted_at IS NULL
        ${PAYMENT_COUNTS_FOR_RECEIVABLE_NET}
        ${PAYMENT_NOT_RETURN_MIRROR}
      GROUP BY p.trade_direction_id
    `
  ]);

  const direction_cards = buildLedgerDirectionCardsFromParts({
    directions: directionKeys.map((r) => ({
      trade_direction_id: r.trade_direction_id,
      direction_name: r.direction_name?.trim() || "Без направления"
    })),
    debts: [
      ...debts.map((r) => ({
        trade_direction_id: r.trade_direction_id,
        amount: r.amount.toString()
      })),
      ...payments
        .filter((r) => r.expense_amt.gt(0))
        .map((r) => ({
          trade_direction_id: r.trade_direction_id,
          amount: r.expense_amt.toString()
        }))
    ],
    payments: payments
      .filter((r) => r.pay_amt.gt(0))
      .map((r) => ({
        trade_direction_id: r.trade_direction_id,
        amount: r.pay_amt.toString()
      }))
  });

  return { direction_cards };
}
