import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { clampPct, decToString } from "./dashboard.helpers";
import { executionPctFromPlanFact } from "../plans/plans.monitoring-aggregates";
import type { SalesMonitoringBuildBase } from "./sales-monitoring.snapshot.base";

import type { SalesMonitoringBreakdownBlock } from "./sales-monitoring.snapshot.rest";
import { listSalesChannelRefs } from "../sales-directions/sales-directions.channels";
import { listTradeDirections } from "../sales-directions/sales-directions.trade";
import {
  salesChannelLabelFromStored,
  tradeDirectionLabelFromStored
} from "../reports/report-display-labels.pure";

export async function buildSalesMonitoringBreakdown(
  base: SalesMonitoringBuildBase
): Promise<SalesMonitoringBreakdownBlock> {
  const { salesScope, allClientScope, tenantId } = base;
  const [directionCatalogRows, channelCatalogRows] = await Promise.all([
    listTradeDirections(tenantId, { is_active: true }),
    listSalesChannelRefs(tenantId, { is_active: true })
  ]);
  const directionCatalog = directionCatalogRows.map((d) => ({ name: d.name, code: d.code }));
  const channelCatalog = channelCatalogRows.map((d) => ({ name: d.name, code: d.code }));
  const [categoryRows, groupRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{ category: string; sales_sum: Prisma.Decimal; orders_count: bigint; line_qty: Prisma.Decimal }>
    >`
      SELECT
        COALESCE(pc.name, '—') AS category,
        COALESCE(SUM(oi.total), 0)::numeric(15,2) AS sales_sum,
        COUNT(DISTINCT o.id)::bigint AS orders_count,
        COALESCE(SUM(oi.qty), 0)::numeric(18,3) AS line_qty
      FROM orders o
      JOIN users u ON u.id = o.agent_id
      JOIN clients c ON c.id = o.client_id
      JOIN order_items oi ON oi.order_id = o.id
      JOIN products p ON p.id = oi.product_id
      LEFT JOIN product_categories pc ON pc.id = p.category_id
      WHERE ${salesScope}
      GROUP BY 1
      ORDER BY sales_sum DESC
    `,
    prisma.$queryRaw<Array<{ product_group: string; sales_sum: Prisma.Decimal }>>`
      SELECT
        COALESCE(NULLIF(TRIM(pg.name), ''), 'Без группы') AS product_group,
        COALESCE(SUM(oi.total), 0)::numeric(15,2) AS sales_sum
      FROM orders o
      JOIN users u ON u.id = o.agent_id
      JOIN clients c ON c.id = o.client_id
      JOIN order_items oi ON oi.order_id = o.id
      JOIN products p ON p.id = oi.product_id
      LEFT JOIN product_catalog_groups pg ON pg.id = p.product_group_id
      WHERE ${salesScope}
      GROUP BY 1
      ORDER BY sales_sum DESC
    `
  ]);
  const catGrand = categoryRows.reduce((acc, r) => acc.add(r.sales_sum), new Prisma.Decimal(0));
  const category_sales = categoryRows.map((r) => ({
    category: r.category,
    sales_sum: decToString(r.sales_sum),
    share_pct: catGrand.gt(0) ? clampPct(r.sales_sum.div(catGrand).mul(100).toNumber()) : 0,
    orders_count: Number(r.orders_count ?? 0n),
    line_qty: decToString(r.line_qty)
  }));
  // Fallback: agar mapping hali to'liq yuritilmagan bo'lsa ham guruh chart bo'sh qolmasin.
  const groupRowsEffective =
    groupRows.length > 0
      ? groupRows
      : [
          {
            product_group: "Без классификации",
            sales_sum: categoryRows.reduce((acc, r) => acc.add(r.sales_sum), new Prisma.Decimal(0))
          }
        ];
  const groupGrand = groupRowsEffective.reduce((acc, r) => acc.add(r.sales_sum), new Prisma.Decimal(0));
  const product_group_sales = groupRowsEffective.map((r) => ({
    product_group: r.product_group,
    sales_sum: decToString(r.sales_sum),
    share_pct: groupGrand.gt(0) ? clampPct(r.sales_sum.div(groupGrand).mul(100).toNumber()) : 0
  }));

  const [branchPerfRows, branchOkbRows] = await Promise.all([
    prisma.$queryRaw<Array<{ branch: string; akb: bigint; fact_sales: Prisma.Decimal }>>`
      WITH sales AS (
        SELECT
          COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch,
          COUNT(DISTINCT o.client_id)::bigint AS akb,
          COALESCE(SUM(oi.total), 0)::numeric(15,2) AS fact_sales
        FROM orders o
        JOIN users u ON u.id = o.agent_id
        JOIN clients c ON c.id = o.client_id
        JOIN order_items oi ON oi.order_id = o.id
        WHERE ${salesScope}
        GROUP BY 1
      )
      SELECT * FROM sales ORDER BY fact_sales DESC
    `,
    prisma.$queryRaw<Array<{ branch: string; okb: bigint }>>`
      SELECT
        COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch,
        COUNT(DISTINCT caa.client_id)::bigint AS okb
      FROM client_agent_assignments caa
      JOIN users u ON u.id = caa.agent_id
      JOIN clients c ON c.id = caa.client_id
      WHERE ${allClientScope}
      GROUP BY 1
    `
  ]);
  const okbByBranch = new Map(branchOkbRows.map((r) => [r.branch, Number(r.okb ?? 0n)]));
  const withSales = new Set(branchPerfRows.map((r) => r.branch));
  const branchRows = [
    ...branchPerfRows,
    ...branchOkbRows
      .filter((r) => !withSales.has(r.branch))
      .map((r) => ({ branch: r.branch, akb: 0n, fact_sales: new Prisma.Decimal(0) }))
  ];
  const branchSorted = branchRows.sort((a, b) => {
    const cmp = b.fact_sales.comparedTo(a.fact_sales);
    if (cmp !== 0) return cmp;
    return a.branch.localeCompare(b.branch, "ru");
  });
  const planByBranch = base.planAggregates.byBranch;
  const branch_performance = branchSorted.map((r, idx) => {
    const akbN = Number(r.akb);
    const okbN = okbByBranch.get(r.branch) ?? 0;
    const cov = okbN > 0 ? clampPct((akbN / okbN) * 100) : 0;
    const planDec = planByBranch.get(r.branch) ?? new Prisma.Decimal(0);
    const factNum = Number(decToString(r.fact_sales));
    return {
      branch: r.branch,
      akb: akbN,
      okb: okbN,
      coverage_pct: cov,
      plan_sales: decToString(planDec),
      fact_sales: decToString(r.fact_sales),
      execution_pct: executionPctFromPlanFact(planDec, factNum),
      rank: idx + 1
    };
  });

  const [supRows, tdRows, dailyRows, chRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        supervisor_id: number | null;
        supervisor_name: string | null;
        akb: bigint;
        orders_count: bigint;
        fact_sales: Prisma.Decimal;
      }>
    >`
      SELECT
        sup.id AS supervisor_id,
        COALESCE(NULLIF(TRIM(sup.name), ''), 'Без супервайзера') AS supervisor_name,
        COUNT(DISTINCT o.client_id)::bigint AS akb,
        COUNT(DISTINCT o.id)::bigint AS orders_count,
        COALESCE(SUM(oi.total), 0)::numeric(15,2) AS fact_sales
      FROM orders o
      JOIN users u ON u.id = o.agent_id
      LEFT JOIN users sup ON sup.id = u.supervisor_user_id AND lower(sup.role) = 'supervisor'
      JOIN clients c ON c.id = o.client_id
      JOIN order_items oi ON oi.order_id = o.id
      WHERE ${salesScope}
      GROUP BY 1, 2
      ORDER BY fact_sales DESC
    `,
    prisma.$queryRaw<Array<{ direction: string; sales_sum: Prisma.Decimal }>>`
      SELECT
        COALESCE(NULLIF(TRIM(u.trade_direction), ''), '—') AS direction,
        COALESCE(SUM(oi.total), 0)::numeric(15,2) AS sales_sum
      FROM orders o
      JOIN users u ON u.id = o.agent_id
      JOIN clients c ON c.id = o.client_id
      JOIN order_items oi ON oi.order_id = o.id
      WHERE ${salesScope}
      GROUP BY 1
      ORDER BY sales_sum DESC
    `,
    prisma.$queryRaw<Array<{ day: string; sales_sum: Prisma.Decimal; orders_count: bigint }>>`
      SELECT
        (o.created_at AT TIME ZONE 'UTC')::date::text AS day,
        COALESCE(SUM(oi.total), 0)::numeric(15,2) AS sales_sum,
        COUNT(DISTINCT o.id)::bigint AS orders_count
      FROM orders o
      JOIN users u ON u.id = o.agent_id
      JOIN clients c ON c.id = o.client_id
      JOIN order_items oi ON oi.order_id = o.id
      WHERE ${salesScope}
      GROUP BY 1
      ORDER BY day ASC
    `,
    prisma.$queryRaw<
      Array<{
        channel: string;
        sales_sum: Prisma.Decimal;
        orders_count: bigint;
        active_clients: bigint;
      }>
    >`
      SELECT
        COALESCE(NULLIF(TRIM(c.sales_channel), ''), '—') AS channel,
        COALESCE(SUM(oi.total), 0)::numeric(15,2) AS sales_sum,
        COUNT(DISTINCT o.id)::bigint AS orders_count,
        COUNT(DISTINCT o.client_id)::bigint AS active_clients
      FROM orders o
      JOIN users u ON u.id = o.agent_id
      JOIN clients c ON c.id = o.client_id
      JOIN order_items oi ON oi.order_id = o.id
      WHERE ${salesScope}
      GROUP BY 1
      ORDER BY sales_sum DESC
    `
  ]);
  const planBySupervisor = base.planAggregates.bySupervisor;
  const supervisor_performance = supRows.map((r, idx) => {
    const fact = new Prisma.Decimal(r.fact_sales.toString());
    const planDec = planBySupervisor.get(r.supervisor_id) ?? new Prisma.Decimal(0);
    const factNum = Number(decToString(fact));
    const gap = planDec.sub(fact);
    return {
      supervisor_id: r.supervisor_id,
      supervisor_name: (r.supervisor_name ?? "Без супервайзера").trim() || "Без супервайзера",
      akb: Number(r.akb),
      orders_count: Number(r.orders_count ?? 0n),
      plan_sales: decToString(planDec),
      fact_sales: decToString(r.fact_sales),
      execution_pct: executionPctFromPlanFact(planDec, factNum),
      plan_fact_gap: decToString(gap),
      rank: idx + 1
    };
  });

  const tdMerged = new Map<string, Prisma.Decimal>();
  for (const r of tdRows) {
    const direction = tradeDirectionLabelFromStored(r.direction, directionCatalog) || r.direction;
    tdMerged.set(direction, (tdMerged.get(direction) ?? new Prisma.Decimal(0)).add(r.sales_sum));
  }
  const tdLabeled = [...tdMerged.entries()].sort((a, b) => b[1].comparedTo(a[1]));
  const tdGrand = tdLabeled.reduce((acc, [, sum]) => acc.add(sum), new Prisma.Decimal(0));
  const trade_directions = tdLabeled.map(([direction, sales_sum]) => ({
    direction,
    sales_sum: decToString(sales_sum),
    share_pct: tdGrand.gt(0) ? clampPct(sales_sum.div(tdGrand).mul(100).toNumber()) : 0
  }));

  const daily_sales = dailyRows.map((r) => ({
    day: r.day,
    sales_sum: decToString(r.sales_sum),
    orders_count: Number(r.orders_count)
  }));
  const chMerged = new Map<
    string,
    { sales_sum: Prisma.Decimal; orders_count: number; active_clients: number }
  >();
  for (const r of chRows) {
    const channel = salesChannelLabelFromStored(r.channel, channelCatalog) || r.channel;
    const prev = chMerged.get(channel) ?? {
      sales_sum: new Prisma.Decimal(0),
      orders_count: 0,
      active_clients: 0
    };
    chMerged.set(channel, {
      sales_sum: prev.sales_sum.add(r.sales_sum),
      orders_count: prev.orders_count + Number(r.orders_count ?? 0n),
      active_clients: prev.active_clients + Number(r.active_clients ?? 0n)
    });
  }
  const chLabeled = [...chMerged.entries()].sort((a, b) => b[1].sales_sum.comparedTo(a[1].sales_sum));
  const chGrand = chLabeled.reduce((acc, [, r]) => acc.add(r.sales_sum), new Prisma.Decimal(0));
  const sales_channels = chLabeled.map(([channel, r]) => {
    const ordN = r.orders_count;
    const sumN = Number(decToString(r.sales_sum));
    const avgCheck = ordN > 0 ? decToString(Math.round((sumN / ordN + Number.EPSILON) * 100) / 100) : "0";
    return {
      channel,
      sales_sum: decToString(r.sales_sum),
      share_pct: chGrand.gt(0) ? clampPct(r.sales_sum.div(chGrand).mul(100).toNumber()) : 0,
      orders_count: ordN,
      active_clients: r.active_clients,
      avg_check: avgCheck
    };
  });
  return {
    category_sales,
    product_group_sales,
    branch_performance,
    supervisor_performance,
    trade_directions,
    daily_sales,
    sales_channels
  };
}
