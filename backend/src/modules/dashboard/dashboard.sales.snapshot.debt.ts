import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { clampPct } from "./dashboard.helpers";
import { loadLedgerCardNetByClient } from "../client-balances/client-balances.ledger";
import {
  DEBT_AGE_BUCKETS,
  debtAgingFromClientNets
} from "./dashboard.sales.debt-aging.pure";
import type { SalesDashboardSnapshot } from "./dashboard.sales.types";
import type { SalesSnapshotQueryCtx } from "./dashboard.sales.snapshot.types";

function hasNarrowingFilter(ctx: SalesSnapshotQueryCtx): boolean {
  const f = ctx.filters;
  return (
    f.payment_types.length > 0 ||
    f.supervisor_ids.length > 0 ||
    f.agent_ids.length > 0 ||
    f.trade_directions.length > 0 ||
    f.territory_1_list.length > 0 ||
    f.territory_2_list.length > 0 ||
    f.territory_3_list.length > 0 ||
    f.category_ids.length > 0 ||
    f.manufacturer_ids.length > 0 ||
    f.group_ids.length > 0 ||
    f.brand_ids.length > 0 ||
    f.territory_ids.length > 0 ||
    ctx.territoryTerms.length > 0
  );
}

/** Qarz — mijoz kartasidagi manfiy qoldiq. Sana filtri emas, bugungi karta. */
export async function fetchSalesSnapshotDebtBlock(
  ctx: SalesSnapshotQueryCtx
): Promise<SalesDashboardSnapshot["debt_aging"]> {
  const clientIds = hasNarrowingFilter(ctx)
    ? (
        await prisma.$queryRaw<Array<{ client_id: number }>>`
          SELECT DISTINCT o.client_id
          FROM orders o
          JOIN users u ON u.id = o.agent_id
          JOIN clients c ON c.id = o.client_id
          WHERE ${ctx.salesScope}
        `
      ).map((r) => Number(r.client_id))
    : (
        await prisma.client.findMany({
          where: { tenant_id: ctx.tenantId },
          select: { id: true }
        })
      ).map((c) => c.id);

  const nets = await loadLedgerCardNetByClient(ctx.tenantId, clientIds);
  const debtorIds = [...nets.entries()].filter(([, net]) => net.lt(0)).map(([id]) => id);
  const ageByClient = new Map<number, number>();
  if (debtorIds.length > 0) {
    const ages = await prisma.$queryRaw<Array<{ client_id: number; age_days: number }>>`
      SELECT o.client_id,
        (CURRENT_DATE - MIN(o.created_at)::date)::int AS age_days
      FROM orders o
      WHERE o.tenant_id = ${ctx.tenantId}
        AND o.order_type = 'order'
        AND o.status = 'delivered'
        AND o.client_id IN (${Prisma.join(debtorIds)})
      GROUP BY o.client_id
    `;
    for (const row of ages) ageByClient.set(Number(row.client_id), Number(row.age_days));
  }

  const aged = debtAgingFromClientNets(
    debtorIds.map((id) => ({
      net: Number(nets.get(id)?.toString() ?? 0),
      ageDays: ageByClient.get(id) ?? 31
    }))
  );
  const total = new Prisma.Decimal(aged.total.toFixed(2));
  return {
    total_debt: total.toString(),
    debtors_count: aged.debtors,
    buckets: DEBT_AGE_BUCKETS.map((key) => {
      const sum = new Prisma.Decimal(aged.buckets[key].toFixed(2));
      return {
        key,
        sum: sum.toString(),
        share_pct: total.gt(0) ? clampPct(sum.div(total).mul(100).toNumber()) : 0
      };
    })
  };
}
