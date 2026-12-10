import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { toFio } from "../staff/staff.shared.helpers";
import { branchLabelLookup, branchVisibleName } from "../tenant-settings/branch-display.pure";
import { loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";
import type { ZpFillInput, ZpKpiFact, ZpPayrollAmount } from "./daily-report.zp.excel";
import {
  buildZpOccupancyRows,
  formatZpSheetName,
  zpReportYearMonth,
  type ZpOccupancyRow,
  type ZpSlotLink
} from "./daily-report.zp.pure";

/** Oy boshi → MTD (`now`) yoki oy oxiri (agar `now` oydan keyin). UTC+5. */
function monthRangeTashkent(
  year: number,
  month: number,
  now = new Date()
): { from: Date; to: Date } {
  const fromMs = Date.UTC(year, month - 1, 1) - 5 * 60 * 60 * 1000;
  const monthEndMs = Date.UTC(year, month, 1) - 5 * 60 * 60 * 1000;
  const toMs = Math.min(monthEndMs, now.getTime());
  return { from: new Date(fromMs), to: new Date(Math.max(fromMs, toMs)) };
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function zpTemplatePath(): string {
  return path.join(process.cwd(), "assets", "daily-reports", "zp-dashboard-template.xlsx");
}

export async function loadZpDashboardFillInput(
  tenantId: number,
  now = new Date()
): Promise<ZpFillInput> {
  const { year, month } = zpReportYearMonth(now);
  const { from, to } = monthRangeTashkent(year, month, now);
  const sheetName = formatZpSheetName(year, month);

  const [sources, slots, groups] = await Promise.all([
    loadBranchLabelSources(tenantId),
    prisma.workSlot.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        is_active: true,
        slot_type: { in: ["agent", "svr", "supervisor"] }
      },
      select: {
        id: true,
        slot_code: true,
        slot_type: true,
        branch_code: true,
        supervisee_agent_slot_ids: true,
        user_links: {
          where: {
            started_at: { lt: to },
            OR: [{ ended_at: null }, { ended_at: { gt: from } }]
          },
          select: {
            user_id: true,
            started_at: true,
            ended_at: true,
            user: { select: { name: true, first_name: true, last_name: true, middle_name: true } }
          },
          orderBy: { started_at: "asc" }
        }
      },
      orderBy: [{ sort_order: "asc" }, { id: "asc" }]
    }),
    prisma.kpiGroup.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: [{ sort_order: "asc" }, { id: "asc" }],
      select: { id: true, name: true }
    })
  ]);

  const lookup = branchLabelLookup(sources);
  const links: ZpSlotLink[] = [];
  for (const slot of slots) {
    for (const link of slot.user_links) {
      links.push({
        slotId: slot.id,
        slotCode: slot.slot_code,
        slotType: slot.slot_type,
        branch: branchVisibleName(slot.branch_code, lookup) || slot.branch_code || "",
        userId: link.user_id,
        userName: toFio(link.user),
        startedAt: link.started_at.toISOString(),
        endedAt: link.ended_at ? link.ended_at.toISOString() : null,
        superviseeSlotIds: slot.supervisee_agent_slot_ids ?? []
      });
    }
  }

  const rows = buildZpOccupancyRows(links);
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const groupIds = groups.map((g) => g.id);

  const [kpiFacts, payroll] = await Promise.all([
    loadKpiFacts(tenantId, year, month, from, to, userIds, groupIds),
    loadPayrollAmounts(tenantId, year, month, userIds)
  ]);

  return {
    templatePath: zpTemplatePath(),
    sheetName,
    kpiGroupNames: groups.map((g) => g.name),
    kpiGroupIds: groupIds,
    rows,
    kpiFacts: enrichSvrFacts(rows, kpiFacts, links),
    payroll
  };
}

function enrichSvrFacts(
  rows: ZpOccupancyRow[],
  facts: ZpKpiFact[],
  allLinks: ZpSlotLink[]
): ZpKpiFact[] {
  const out = [...facts];
  for (const row of rows) {
    if (!/svr|supervisor/i.test(row.slotType) || row.superviseeSlotIds.length === 0) continue;
    const teamUserIds = new Set(
      allLinks.filter((l) => row.superviseeSlotIds.includes(l.slotId)).map((l) => l.userId)
    );
    const byGroup = new Map<number, ZpKpiFact>();
    for (const f of facts) {
      if (!teamUserIds.has(f.userId)) continue;
      const own = facts.find((x) => x.userId === row.userId && x.kpiGroupId === f.kpiGroupId);
      const prev = byGroup.get(f.kpiGroupId) ?? {
        userId: row.userId,
        kpiGroupId: f.kpiGroupId,
        plan: own?.plan ?? 0,
        orderAmount: 0,
        returnAmount: 0,
        consignmentFact: 0
      };
      prev.orderAmount += f.orderAmount;
      prev.returnAmount += f.returnAmount;
      prev.consignmentFact += f.consignmentFact;
      byGroup.set(f.kpiGroupId, prev);
    }
    for (const v of byGroup.values()) {
      const idx = out.findIndex((x) => x.userId === row.userId && x.kpiGroupId === v.kpiGroupId);
      if (idx >= 0) out[idx] = v;
      else out.push(v);
    }
  }
  return out;
}

async function loadKpiFacts(
  tenantId: number,
  year: number,
  month: number,
  from: Date,
  to: Date,
  userIds: number[],
  groupIds: number[]
): Promise<ZpKpiFact[]> {
  if (!userIds.length || !groupIds.length) return [];

  const plans = await prisma.salesKpiPlan.findMany({
    where: { tenant_id: tenantId, year, month },
    select: {
      kpi_group_id: true,
      targets: {
        where: { user_id: { in: userIds } },
        select: { user_id: true, cost: true }
      }
    }
  });

  const orderRows = await prisma.$queryRaw<
    Array<{
      user_id: number;
      kpi_group_id: number;
      tip: string;
      amount: unknown;
      consignment: boolean;
    }>
  >`
    SELECT
      o.agent_id AS user_id,
      kgp.kpi_group_id,
      CASE WHEN o.order_type IN ('return', 'partial_return', 'return_by_order') THEN 'return' ELSE 'order' END AS tip,
      SUM(oi.total) AS amount,
      BOOL_OR(o.is_consignment) AS consignment
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN kpi_group_products kgp ON kgp.product_id = oi.product_id
    WHERE o.tenant_id = ${tenantId}
      AND o.agent_id IN (${Prisma.join(userIds)})
      AND kgp.kpi_group_id IN (${Prisma.join(groupIds)})
      AND o.created_at >= ${from}
      AND o.created_at < ${to}
    GROUP BY 1, 2, 3
  `;

  const map = new Map<string, ZpKpiFact>();
  const key = (u: number, g: number) => `${u}:${g}`;
  for (const uid of userIds) {
    for (const gid of groupIds) {
      map.set(key(uid, gid), {
        userId: uid,
        kpiGroupId: gid,
        plan: 0,
        orderAmount: 0,
        returnAmount: 0,
        consignmentFact: 0
      });
    }
  }
  for (const plan of plans) {
    for (const t of plan.targets) {
      const row = map.get(key(t.user_id, plan.kpi_group_id));
      if (row) row.plan += num(t.cost);
    }
  }
  for (const row of orderRows) {
    const cur = map.get(key(Number(row.user_id), Number(row.kpi_group_id)));
    if (!cur) continue;
    const amount = num(row.amount);
    if (row.tip === "return") cur.returnAmount += amount;
    else cur.orderAmount += amount;
    if (row.consignment) cur.consignmentFact += amount;
  }
  return [...map.values()];
}

async function loadPayrollAmounts(
  tenantId: number,
  year: number,
  month: number,
  userIds: number[]
): Promise<ZpPayrollAmount[]> {
  if (!userIds.length) return [];
  const records = await prisma.payrollRecord.findMany({
    where: { tenant_id: tenantId, year, month, user_id: { in: userIds } },
    select: {
      user_id: true,
      base_salary: true,
      gross: true,
      lines: { select: { amount: true, item_id: true } }
    }
  });
  const itemIds = [...new Set(records.flatMap((r) => r.lines.map((l) => l.item_id)))];
  const items = itemIds.length
    ? await prisma.payrollItem.findMany({
        where: { tenant_id: tenantId, id: { in: itemIds } },
        select: { id: true, code: true, name: true }
      })
    : [];
  const itemById = new Map(items.map((i) => [i.id, i]));

  return records.map((r) => {
    let dorojniy = 0;
    for (const line of r.lines) {
      const item = itemById.get(line.item_id);
      const label = `${item?.code ?? ""} ${item?.name ?? ""}`.toLowerCase();
      if (label.includes("doroj") || label.includes("дорож") || label.includes("yo'l") || label.includes("yol ")) {
        dorojniy += num(line.amount);
      }
    }
    return {
      userId: r.user_id,
      oylik: num(r.gross),
      fixsa: num(r.base_salary),
      dorojniy
    };
  });
}
