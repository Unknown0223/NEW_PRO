/**
 * SalesDoc `/dashboard/daily/getData` + getDataSale — filial bo‘yicha kunlik KPI.
 * SALEC: «Филиал» = users.branch (branchVisibleName).
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { listCalendarWorkingDays, ymdOf } from "../../lib/workday-calendar";
import {
  loadMonitoringPlanAggregates,
  OFFICIAL_KPI_PLAN_STATUSES
} from "../plans/plans.monitoring-aggregates";
import { parseWorkdaysState } from "../tabel/workdays.service";
import {
  branchLabelLookup,
  branchVisibleName,
  type BranchLabelSource
} from "../tenant-settings/branch-display.pure";
import { loadTenantBranchesForAccess } from "../tenant-settings/tenant-settings.profile.read";
import {
  computeRecommendedPlan,
  successVisitPct
} from "./dashboard.dealers-daily.recommended";
import type {
  DealersDailyRow,
  DealersDailySnapshot,
  DealersDailyTotals
} from "./dashboard.dealers-daily.types";
import { normalizeYmd } from "./dashboard.helpers";

type SaleRow = { branch: string; sum: Prisma.Decimal; volume: Prisma.Decimal; quantity: Prisma.Decimal };
type VisitRow = {
  branch: string;
  planned: bigint;
  visited: bigint;
  visited_planned: bigint;
  akb: bigint;
  refusals: bigint;
  photos: bigint;
};

function emptyTotals(): DealersDailyTotals {
  return {
    sum: 0,
    volume: 0,
    quantity: 0,
    planned_visits: 0,
    visited: 0,
    akb: 0,
    refusals: 0,
    not_visited: 0,
    photo_reports: 0,
    successful_visits_pct: 0,
    recommended_plan: 0,
    fact: 0,
    index_pct: 0
  };
}

function numDec(v: Prisma.Decimal | null | undefined): number {
  if (v == null) return 0;
  const n = Number(v.toString());
  return Number.isFinite(n) ? n : 0;
}

function resolveName(raw: string, lookup: Map<string, string>): string {
  if (raw === "—") return "—";
  return branchVisibleName(raw, lookup) ?? raw;
}

async function loadDaySales(tenantId: number, dayStart: Date, dayEnd: Date): Promise<SaleRow[]> {
  return prisma.$queryRaw<SaleRow[]>`
    SELECT
      COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch,
      COALESCE(SUM(oi.total), 0)::numeric(18,2) AS sum,
      COALESCE(SUM(oi.qty * COALESCE(p.volume_m3, 0)), 0)::numeric(18,6) AS volume,
      COALESCE(SUM(oi.qty), 0)::numeric(18,3) AS quantity
    FROM orders o
    JOIN users u ON u.id = o.agent_id
    JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN products p ON p.id = oi.product_id
    WHERE o.tenant_id = ${tenantId}
      AND o.created_at >= ${dayStart}
      AND o.created_at < ${dayEnd}
      AND o.order_type = 'order'
      AND o.status NOT IN ('cancelled', 'returned')
    GROUP BY 1
  `;
}

async function loadMtdSales(
  tenantId: number,
  monthStart: Date,
  dayEnd: Date
): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<Array<{ branch: string; sum: Prisma.Decimal }>>`
    SELECT
      COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch,
      COALESCE(SUM(oi.total), 0)::numeric(18,2) AS sum
    FROM orders o
    JOIN users u ON u.id = o.agent_id
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.tenant_id = ${tenantId}
      AND o.created_at >= ${monthStart}
      AND o.created_at < ${dayEnd}
      AND o.order_type = 'order'
      AND o.status NOT IN ('cancelled', 'returned')
    GROUP BY 1
  `;
  return new Map(rows.map((r) => [r.branch, numDec(r.sum)]));
}

async function loadDayVisits(
  tenantId: number,
  dayStart: Date,
  dayEnd: Date,
  weekday: number
): Promise<VisitRow[]> {
  return prisma.$queryRaw<VisitRow[]>`
    WITH planned AS (
      SELECT DISTINCT caa.agent_id, caa.client_id,
             COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch
      FROM client_agent_assignments caa
      JOIN users u ON u.id = caa.agent_id
      WHERE caa.tenant_id = ${tenantId}
        AND (
          (caa.visit_date IS NOT NULL AND caa.visit_date >= ${dayStart} AND caa.visit_date < ${dayEnd})
          OR (caa.visit_date IS NULL AND caa.visit_weekdays::jsonb @> ${JSON.stringify([weekday])}::jsonb)
        )
    ),
    visits AS (
      SELECT DISTINCT av.agent_id, av.client_id,
             COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch
      FROM agent_visits av
      JOIN users u ON u.id = av.agent_id
      WHERE av.tenant_id = ${tenantId}
        AND av.client_id IS NOT NULL
        AND av.checked_in_at >= ${dayStart}
        AND av.checked_in_at < ${dayEnd}
    ),
    refusals AS (
      SELECT COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch, COUNT(*)::bigint AS refusals
      FROM client_refusals cr
      JOIN users u ON u.id = cr.agent_id
      WHERE cr.tenant_id = ${tenantId}
        AND cr.created_at >= ${dayStart}
        AND cr.created_at < ${dayEnd}
      GROUP BY 1
    ),
    photos AS (
      SELECT COALESCE(NULLIF(TRIM(u.branch), ''), '—') AS branch, COUNT(*)::bigint AS photos
      FROM client_photo_reports pr
      JOIN users u ON u.id = pr.created_by_user_id
      WHERE pr.tenant_id = ${tenantId}
        AND pr.deleted_at IS NULL
        AND pr.created_by_user_id IS NOT NULL
        AND pr.created_at >= ${dayStart}
        AND pr.created_at < ${dayEnd}
      GROUP BY 1
    ),
    planned_cnt AS (
      SELECT branch, COUNT(*)::bigint AS planned FROM planned GROUP BY 1
    ),
    visit_cnt AS (
      SELECT branch, COUNT(*)::bigint AS visited,
             COUNT(DISTINCT client_id)::bigint AS akb
      FROM visits GROUP BY 1
    ),
    visited_planned AS (
      SELECT v.branch, COUNT(*)::bigint AS visited_planned
      FROM visits v
      JOIN planned p ON p.agent_id = v.agent_id AND p.client_id = v.client_id AND p.branch = v.branch
      GROUP BY 1
    ),
    keys AS (
      SELECT branch FROM planned_cnt
      UNION SELECT branch FROM visit_cnt
      UNION SELECT branch FROM refusals
      UNION SELECT branch FROM photos
    )
    SELECT
      k.branch,
      COALESCE(pc.planned, 0)::bigint AS planned,
      COALESCE(vc.visited, 0)::bigint AS visited,
      COALESCE(vp.visited_planned, 0)::bigint AS visited_planned,
      COALESCE(vc.akb, 0)::bigint AS akb,
      COALESCE(rf.refusals, 0)::bigint AS refusals,
      COALESCE(ph.photos, 0)::bigint AS photos
    FROM keys k
    LEFT JOIN planned_cnt pc ON pc.branch = k.branch
    LEFT JOIN visit_cnt vc ON vc.branch = k.branch
    LEFT JOIN visited_planned vp ON vp.branch = k.branch
    LEFT JOIN refusals rf ON rf.branch = k.branch
    LEFT JOIN photos ph ON ph.branch = k.branch
  `;
}

async function listActiveBranchKeys(tenantId: number): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ branch: string }>>`
    SELECT DISTINCT COALESCE(NULLIF(TRIM(branch), ''), '—') AS branch
    FROM users
    WHERE tenant_id = ${tenantId}
      AND is_active = true
      AND LOWER(role) = 'agent'
    ORDER BY 1
  `;
  return rows.map((r) => r.branch);
}

export async function getDealersDailySnapshot(
  tenantId: number,
  dateInput?: string
): Promise<DealersDailySnapshot> {
  const date = normalizeYmd(dateInput);
  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const weekday = ((dayStart.getUTCDay() + 6) % 7) + 1;
  const year = Number.parseInt(date.slice(0, 4), 10);
  const month = Number.parseInt(date.slice(5, 7), 10);
  const monthStart = new Date(`${ymdOf(year, month, 1)}T00:00:00.000Z`);

  const [tenantRow, catalogBranches, sales, mtdMap, visits, planAgg, branchKeys] =
    await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } }),
      loadTenantBranchesForAccess(tenantId),
      loadDaySales(tenantId, dayStart, dayEnd),
      loadMtdSales(tenantId, monthStart, dayEnd),
      loadDayVisits(tenantId, dayStart, dayEnd, weekday),
      loadMonitoringPlanAggregates(tenantId, month, year, {
        tenantId,
        agent_ids: [],
        supervisor_ids: [],
        branch_codes: [],
        territory_1_list: [],
        territory_2_list: [],
        territory_3_list: [],
        territory_terms: []
      }, OFFICIAL_KPI_PLAN_STATUSES),
      listActiveBranchKeys(tenantId)
    ]);

  const workdays = parseWorkdaysState(tenantRow?.settings ?? {});
  const workingYm = listCalendarWorkingDays(workdays, "agent", null, year, month);
  const totalWorkingDays = workingYm.length;
  const workedDays = workingYm.filter((d) => d <= date).length;

  const lookup = branchLabelLookup(catalogBranches as BranchLabelSource[]);
  const salesMap = new Map(sales.map((r) => [r.branch, r]));
  const visitMap = new Map(visits.map((r) => [r.branch, r]));

  const keySet = new Set<string>([
    ...branchKeys,
    ...salesMap.keys(),
    ...visitMap.keys(),
    ...planAgg.byBranch.keys()
  ]);
  for (const b of catalogBranches) {
    const name = (b.name ?? "").trim();
    const code = (b.code ?? "").trim();
    if (name) keySet.add(name);
    if (code) keySet.add(code);
  }

  const keys = [...keySet].sort((a, b) =>
    resolveName(a, lookup).localeCompare(resolveName(b, lookup), "ru")
  );

  const rows: DealersDailyRow[] = [];
  const totals = emptyTotals();

  for (const key of keys) {
    const sale = salesMap.get(key);
    const visit = visitMap.get(key);
    const sum = numDec(sale?.sum);
    const volume = numDec(sale?.volume);
    const quantity = numDec(sale?.quantity);
    const planned = Number(visit?.planned ?? 0n);
    const visited = Number(visit?.visited ?? 0n);
    const visitedPlanned = Number(visit?.visited_planned ?? 0n);
    const akb = Number(visit?.akb ?? 0n);
    const refusals = Number(visit?.refusals ?? 0n);
    const photos = Number(visit?.photos ?? 0n);
    const notVisited = Math.max(planned - visitedPlanned, 0);
    const successful = successVisitPct(akb, planned);
    const monthlyPlan = numDec(planAgg.byBranch.get(key));
    const soldMtd = mtdMap.get(key) ?? 0;
    const rec = computeRecommendedPlan({
      monthlyPlan,
      soldMtd,
      totalWorkingDays,
      workedDays: Math.min(workedDays, totalWorkingDays),
      dayFact: sum
    });

    const name = resolveName(key, lookup);
    // Katalogdagi kod kalitini nom bilan dublikat qilmaslik
    if (rows.some((r) => r.name === name) && key !== name) continue;

    rows.push({
      branch_key: key,
      name,
      sum,
      volume,
      quantity,
      planned_visits: planned,
      visited,
      akb,
      refusals,
      not_visited: notVisited,
      photo_reports: photos,
      successful_visits_pct: successful,
      recommended_plan: rec.recommended,
      fact: rec.fact,
      index_pct: rec.index
    });

    totals.sum += sum;
    totals.volume += volume;
    totals.quantity += quantity;
    totals.planned_visits += planned;
    totals.visited += visited;
    totals.akb += akb;
    totals.refusals += refusals;
    totals.not_visited += notVisited;
    totals.photo_reports += photos;
    totals.recommended_plan += rec.recommended;
    totals.fact += rec.fact;
  }

  totals.successful_visits_pct = successVisitPct(totals.akb, totals.planned_visits);
  const totalMonthly = numDec(planAgg.total);
  const totalSold = [...mtdMap.values()].reduce((a, b) => a + b, 0);
  const totalRec = computeRecommendedPlan({
    monthlyPlan: totalMonthly,
    soldMtd: totalSold,
    totalWorkingDays,
    workedDays: Math.min(workedDays, totalWorkingDays),
    dayFact: totals.sum
  });
  totals.index_pct = totalRec.index;

  return { date, rows, totals };
}
