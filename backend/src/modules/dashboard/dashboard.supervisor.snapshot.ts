/**
 * Domain: Dashboard (supervisor / sales / finance snapshot).
 * Boundary: route → filter parse + RBAC scope; servis → Prisma agregatlar + Redis cache (`DASHBOARD_CACHE_TTL`).
 * Bog‘liq: `dashboard.route.ts`, `recordDashboardPerf`, `docs/domain-boundary.md`.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { env } from "../../config/env";
import { getRedisForApp } from "../../lib/redis-cache";
import {
  ORDER_STATUSES,
  ORDER_STATUSES_OUTSTANDING_RECEIVABLE
} from "../orders/order-status";

import {
  dashboardCacheKey,
  endOfTodayUtc,
  getSnapshotCache,
  setSnapshotCache,
  startOfTodayUtc,
  stableJsonStringify
} from "./dashboard.cache";
import {
  bigToNum,
  clampPct,
  csvToIntArray,
  csvToStringArray,
  decToString,
  nonEmpty,
  normalizeYmd
} from "./dashboard.helpers";

import {
  orderScopeSql,
  visitScopeSql,
  planScopeSql,
  expandSupervisorPaymentFilters,
  type SupervisorDashboardFilters,
  type SupervisorDashboardSnapshot,
  type SupervisorEfficiencyRow,
  type SupervisorKpi,
  type SupervisorProductMatrixBlock,
  type SupervisorProductMatrixRow,
  type SupervisorProductRow,
  type SupervisorVisitOutsideDetail,
  type SupervisorVisitPlanDetail,
  type SupervisorVisitRow
} from "./dashboard.supervisor.scope";
import { loadSupervisorProductAnalyticsBlocks } from "./dashboard.supervisor.snapshot-products";
import { loadSupervisorVisitAndSalesBlocks } from "./dashboard.supervisor.snapshot-visits";
import { loadSupervisorMonthlyKpiPlanBlock } from "../plans/plans.monitoring-aggregates";
import { loadPaymentMethodEntriesForResolve } from "../tenant-settings/tenant-settings.profile.read";
import { labelSupervisorPaymentMethods } from "./dashboard.payment-labels";

export async function getSupervisorDashboardSnapshot(
  tenantId: number,
  filters: SupervisorDashboardFilters
): Promise<SupervisorDashboardSnapshot> {
  const snapshotKey = `tenant:${tenantId}:dashboard:supervisor:${stableJsonStringify(filters)}`;
  const cached = await getSnapshotCache<SupervisorDashboardSnapshot>(snapshotKey);
  if (cached) return cached;

  const expanded = await expandSupervisorPaymentFilters(tenantId, filters);
  const dayStart = new Date(`${expanded.date}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const weekday = ((dayStart.getUTCDay() + 6) % 7) + 1;
  const orderScope = orderScopeSql(tenantId, dayStart, dayEnd, expanded);
  const visitScope = visitScopeSql(tenantId, dayStart, dayEnd, expanded);
  const planScope = planScopeSql(tenantId, dayStart, dayEnd, weekday, expanded);


  const { salesAgg, cashAgg, paymentBreakdownRows, mappedVisitRows, totals } =
    await loadSupervisorVisitAndSalesBlocks(
      tenantId,
      dayStart,
      dayEnd,
      filters,
      orderScope,
      visitScope,
      planScope
    );

  const { product_analytics, product_matrix } = await loadSupervisorProductAnalyticsBlocks(orderScope);

  const byAgents: SupervisorEfficiencyRow[] = mappedVisitRows.map((r) => ({
    id: r.agent_id,
    name: r.agent_name,
    agent_code: r.agent_code,
    order_count: r.order_count,
    cancelled_count: r.cancelled_count,
    planned_visits: r.planned_visits,
    visited_total: r.visited_total,
    rejected_visits: r.visits_without_orders,
    unvisited: r.not_visited,
    visit_pct: clampPct(r.planned_visits > 0 ? (r.visited_planned / r.planned_visits) * 100 : 0),
    photo_reports: r.photo_reports,
    photo_outlets: r.photo_outlets,
    photo_count: r.photo_count,
    total_sales_sum: r.sales_sum
  }));

  const supMap = new Map<number, SupervisorEfficiencyRow>();
  for (const row of mappedVisitRows) {
    if (row.supervisor_id == null) continue;
    const prev = supMap.get(row.supervisor_id) ?? {
      id: row.supervisor_id,
      name: row.supervisor_name?.trim() || "Без супервайзера",
      order_count: 0,
      cancelled_count: 0,
      planned_visits: 0,
      visited_total: 0,
      rejected_visits: 0,
      unvisited: 0,
      visit_pct: 0,
      photo_reports: 0,
      photo_outlets: 0,
      photo_count: 0,
      total_sales_sum: "0"
    };
    prev.order_count += row.order_count;
    prev.cancelled_count += row.cancelled_count;
    prev.planned_visits += row.planned_visits;
    prev.visited_total += row.visited_total;
    prev.rejected_visits += row.visits_without_orders;
    prev.unvisited += row.not_visited;
    prev.photo_reports += row.photo_reports;
    prev.photo_outlets += row.photo_outlets;
    prev.photo_count += row.photo_count;
    prev.total_sales_sum = new Prisma.Decimal(prev.total_sales_sum).plus(row.sales_sum).toFixed(2);
    supMap.set(row.supervisor_id, prev);
  }
  const bySupervisors = Array.from(supMap.values())
    .map((s) => ({
      ...s,
      visit_pct: clampPct(s.planned_visits > 0 ? ((s.planned_visits - s.unvisited) / s.planned_visits) * 100 : 0)
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  const salesByPaymentMethod = labelSupervisorPaymentMethods(
    paymentBreakdownRows,
    await loadPaymentMethodEntriesForResolve(tenantId)
  );

  const monthlyPlan = await loadSupervisorMonthlyKpiPlanBlock(tenantId, filters);

  const kpi: SupervisorKpi = {
    total_sales_sum: decToString(salesAgg[0]?.s),
    cash_sales_sum: decToString(cashAgg[0]?.s),
    sales_by_payment_method: salesByPaymentMethod,
    monthly_kpi_plan_sum: monthlyPlan.planSum,
    monthly_kpi_fact_mtd_sum: monthlyPlan.factMtdSum,
    monthly_kpi_execution_pct: monthlyPlan.executionPct,
    planned_visits: totals.planned_visits,
    visited_planned: totals.visited_planned,
    visited_total: totals.visited_total,
    successful_visits: totals.visits_with_orders,
    gps_visits: totals.gps_visits,
    photo_reports: totals.photo_reports,
    visit_pct: clampPct(totals.planned_visits > 0 ? (totals.visited_planned / totals.planned_visits) * 100 : 0),
    success_pct: clampPct(totals.visited_total > 0 ? (totals.visits_with_orders / totals.visited_total) * 100 : 0),
    gps_pct: clampPct(totals.planned_visits > 0 ? (totals.gps_visits / totals.planned_visits) * 100 : 0),
    photo_pct: clampPct(totals.planned_visits > 0 ? (totals.photo_reports / totals.planned_visits) * 100 : 0)
  };


  const result: SupervisorDashboardSnapshot = {
    filters,
    kpi,
    product_analytics,
    product_matrix,
    visit_report: {
      rows: mappedVisitRows,
      totals
    },
    efficiency_report: {
      by_agents: byAgents,
      by_supervisors: bySupervisors
    }
  };
  await setSnapshotCache(snapshotKey, result);
  return result;
}

