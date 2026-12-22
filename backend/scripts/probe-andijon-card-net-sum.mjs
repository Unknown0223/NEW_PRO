import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// compiled path not available — use raw SQL for card_net formula mirror
const prisma = new PrismaClient();

const SALESDOC_RETURN_NUMBER = "^(f[0-9]-)?d0_";

const wh = await prisma.$queryRaw`
  SELECT id FROM warehouses WHERE tenant_id=1 AND code='001' LIMIT 1
`;
const whId = Number(wh[0].id);

const stored = await prisma.$queryRaw`
  SELECT
    count(*)::int AS clients,
    count(*) FILTER (WHERE abs(coalesce(cb.balance,0))>0.01)::int AS nonzero,
    coalesce(sum(cb.balance),0)::float8 AS stored_sum
  FROM clients c
  LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
  WHERE c.tenant_id=1 AND c.warehouse_id=${whId} AND c.merged_into_client_id IS NULL
`;

const net = await prisma.$queryRaw`
  WITH ids AS (
    SELECT id FROM clients
    WHERE tenant_id=1 AND warehouse_id=${whId} AND merged_into_client_id IS NULL
  ),
  parts AS (
    SELECT o.client_id, o.total_sum AS debt, 0::numeric AS pay
    FROM orders o
    WHERE o.tenant_id=1 AND o.client_id IN (SELECT id FROM ids)
      AND o.order_type='order' AND o.status='delivered'
    UNION ALL
    SELECT p.client_id,
      CASE WHEN p.entry_kind='client_expense' THEN p.amount ELSE 0 END,
      CASE WHEN p.entry_kind IN ('payment','refund') THEN p.amount ELSE 0 END
    FROM client_payments p
    WHERE p.tenant_id=1 AND p.client_id IN (SELECT id FROM ids)
      AND p.deleted_at IS NULL
      AND coalesce(p.workflow_status,'confirmed') NOT IN ('pending_confirmation','rejected','deleted')
      AND NOT (
        p.entry_kind='payment'
        AND EXISTS (
          SELECT 1 FROM orders ro
          WHERE ro.id=p.order_id AND ro.tenant_id=p.tenant_id
            AND ro.order_type IN ('return','return_by_order','partial_return')
            AND ro.status IN ('delivered','returned')
            AND coalesce(ro.total_sum,0)>0
            AND abs(p.amount - ro.total_sum) < 1
            AND NOT (
              ro.order_type='return'
              AND ro.number ~ ${SALESDOC_RETURN_NUMBER}
            )
        )
      )
    UNION ALL
    SELECT o.client_id, 0::numeric, o.total_sum
    FROM orders o
    WHERE o.tenant_id=1 AND o.client_id IN (SELECT id FROM ids)
      AND o.order_type IN ('return','return_by_order','partial_return')
      AND o.status IN ('delivered','returned')
      AND coalesce(o.total_sum,0)>0
      AND NOT (o.order_type='return' AND o.number ~ ${SALESDOC_RETURN_NUMBER})
      AND NOT EXISTS (
        SELECT 1 FROM sales_returns sr
        WHERE sr.tenant_id=o.tenant_id AND sr.status='posted'
          AND coalesce(sr.refund_amount,0)>0
          AND (sr.mirror_order_id=o.id OR sr.order_id=o.id)
      )
      AND NOT EXISTS (
        SELECT 1 FROM client_payments p
        WHERE p.tenant_id=o.tenant_id AND p.deleted_at IS NULL
          AND p.entry_kind='refund' AND p.order_id=o.id
      )
  )
  SELECT
    coalesce(sum(pay - debt),0)::float8 AS card_net_sum,
    count(*) FILTER (WHERE abs(pay-debt)>0.01)::int AS nonzero_clients
  FROM (
    SELECT client_id, sum(debt) AS debt, sum(pay) AS pay
    FROM parts GROUP BY client_id
  ) t
`;

const uzum = await prisma.$queryRaw`
  SELECT c.client_code, c.name,
    coalesce(cb.balance,0)::float8 AS stored
  FROM clients c
  LEFT JOIN client_balances cb ON cb.client_id=c.id AND cb.tenant_id=1
  WHERE c.client_code='a7_2344' LIMIT 1
`;

const uzumNet = await prisma.$queryRaw`
  WITH cid AS (SELECT id FROM clients WHERE client_code='a7_2344' LIMIT 1),
  parts AS (
    SELECT o.total_sum AS debt, 0::numeric AS pay
    FROM orders o
    WHERE o.client_id=(SELECT id FROM cid)
      AND o.order_type='order' AND o.status='delivered'
    UNION ALL
    SELECT
      CASE WHEN p.entry_kind='client_expense' THEN p.amount ELSE 0 END,
      CASE WHEN p.entry_kind IN ('payment','refund') THEN p.amount ELSE 0 END
    FROM client_payments p
    WHERE p.client_id=(SELECT id FROM cid) AND p.deleted_at IS NULL
      AND coalesce(p.workflow_status,'confirmed') NOT IN ('pending_confirmation','rejected','deleted')
      AND NOT (
        p.entry_kind='payment'
        AND EXISTS (
          SELECT 1 FROM orders ro
          WHERE ro.id=p.order_id AND ro.tenant_id=p.tenant_id
            AND ro.order_type IN ('return','return_by_order','partial_return')
            AND ro.status IN ('delivered','returned')
            AND coalesce(ro.total_sum,0)>0
            AND abs(p.amount - ro.total_sum) < 1
            AND NOT (
              ro.order_type='return'
              AND ro.number ~ ${SALESDOC_RETURN_NUMBER}
            )
        )
      )
    UNION ALL
    SELECT 0::numeric, o.total_sum
    FROM orders o
    WHERE o.client_id=(SELECT id FROM cid)
      AND o.order_type IN ('return','return_by_order','partial_return')
      AND o.status IN ('delivered','returned')
      AND coalesce(o.total_sum,0)>0
      AND NOT (o.order_type='return' AND o.number ~ ${SALESDOC_RETURN_NUMBER})
      AND NOT EXISTS (
        SELECT 1 FROM sales_returns sr
        WHERE sr.tenant_id=o.tenant_id AND sr.status='posted'
          AND coalesce(sr.refund_amount,0)>0
          AND (sr.mirror_order_id=o.id OR sr.order_id=o.id)
      )
      AND NOT EXISTS (
        SELECT 1 FROM client_payments p
        WHERE p.tenant_id=o.tenant_id AND p.deleted_at IS NULL
          AND p.entry_kind='refund' AND p.order_id=o.id
      )
  )
  SELECT coalesce(sum(pay-debt),0)::float8 AS card_net FROM parts
`;

const card = Number(net[0]?.card_net_sum ?? 0);
const sd = -222249955;
console.log(
  JSON.stringify(
    {
      stored: stored[0],
      card_net: net[0],
      uzum: { ...uzum[0], card_net: uzumNet[0]?.card_net },
      ui_obshiy_now: card,
      sd_card: sd,
      match_sd: Math.abs(card - sd) < 1
    },
    null,
    2
  )
);

await prisma.$disconnect();
