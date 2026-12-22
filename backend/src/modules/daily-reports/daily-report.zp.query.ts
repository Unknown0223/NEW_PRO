import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { toFio } from "../staff/staff.shared.helpers";
import { branchLabelLookup, branchVisibleName } from "../tenant-settings/branch-display.pure";
import { loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";
import type { ZpFillInput, ZpKpiFact, ZpPayrollAmount } from "./daily-report.zp.excel";
import {
  buildZpOccupancyRows,
  filterZpLinksForMonth,
  formatZpSheetName,
  zpReportYearMonth,
  type ZpOccupancyRow,
  type ZpSlotLink,
  type ZpSlotMeta
} from "./daily-report.zp.pure";

/** Oy boshi → MTD (`now`) yoki oy oxiri. UTC+5. */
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
  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const [sources, slotsRaw, groups] = await Promise.all([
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
          // Kengroq oyna — keyin pure filter oy kesimini qat’iy qiladi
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
  const slots: ZpSlotMeta[] = slotsRaw.map((slot) => ({
    slotId: slot.id,
    slotCode: slot.slot_code,
    slotType: slot.slot_type,
    branch: branchVisibleName(slot.branch_code, lookup) || slot.branch_code || "",
    superviseeSlotIds: slot.supervisee_agent_slot_ids ?? []
  }));

  const rawLinks: ZpSlotLink[] = [];
  for (const slot of slotsRaw) {
    const meta = slots.find((s) => s.slotId === slot.id)!;
    for (const link of slot.user_links) {
      rawLinks.push({
        ...meta,
        userId: link.user_id,
        userName: toFio(link.user),
        startedAt: link.started_at.toISOString(),
        endedAt: link.ended_at ? link.ended_at.toISOString() : null
      });
    }
  }

  const links = filterZpLinksForMonth(rawLinks, fromIso, toIso);
  const rows = buildZpOccupancyRows(slots, links);
  const userIds = [...new Set(rows.map((r) => r.userId).filter((id): id is number => id != null))];
  const slotIds = slots.map((s) => s.slotId);
  const groupIds = groups.map((g) => g.id);

  const [kpiFacts, payroll] = await Promise.all([
    loadKpiFacts(tenantId, year, month, from, to, rows, slotIds, userIds, groupIds),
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
    if (row.userId == null) continue;
    const teamUserIds = new Set(
      allLinks.filter((l) => row.superviseeSlotIds.includes(l.slotId)).map((l) => l.userId)
    );
    const byGroup = new Map<number, ZpKpiFact>();
    for (const f of facts) {
      if (f.userId == null || !teamUserIds.has(f.userId)) continue;
      const own = facts.find(
        (x) =>
          x.slotId === row.slotId &&
          x.userId === row.userId &&
          x.startedAt === row.startedAt &&
          x.kpiGroupId === f.kpiGroupId
      );
      const prev = byGroup.get(f.kpiGroupId) ?? {
        slotId: row.slotId,
        userId: row.userId,
        startedAt: row.startedAt,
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
      const idx = out.findIndex(
        (x) =>
          x.slotId === row.slotId &&
          x.userId === row.userId &&
          x.startedAt === row.startedAt &&
          x.kpiGroupId === v.kpiGroupId
      );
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
  rows: ZpOccupancyRow[],
  slotIds: number[],
  userIds: number[],
  groupIds: number[]
): Promise<ZpKpiFact[]> {
  if (!groupIds.length || !slotIds.length) return [];

  const plans = await prisma.salesKpiPlan.findMany({
    where: { tenant_id: tenantId, year, month },
    select: {
      kpi_group_id: true,
      targets: {
        where: {
          OR: [{ work_slot_id: { in: slotIds } }, ...(userIds.length ? [{ user_id: { in: userIds } }] : [])]
        },
        select: { user_id: true, work_slot_id: true, cost: true }
      }
    }
  });

  const planBySlotGroup = new Map<string, number>();
  const pk = (slotId: number, gid: number) => `${slotId}:${gid}`;
  for (const plan of plans) {
    for (const t of plan.targets) {
      if (t.work_slot_id != null && slotIds.includes(t.work_slot_id)) {
        const k = pk(t.work_slot_id, plan.kpi_group_id);
        planBySlotGroup.set(k, (planBySlotGroup.get(k) ?? 0) + num(t.cost));
      }
    }
  }
  // work_slot_id bo‘sh targetlar: user orqali slotga yopishtirish (occupied rows)
  for (const plan of plans) {
    for (const t of plan.targets) {
      if (t.work_slot_id != null) continue;
      for (const row of rows) {
        if (row.userId !== t.user_id || row.red) continue;
        const k = pk(row.slotId, plan.kpi_group_id);
        if (!planBySlotGroup.has(k)) {
          planBySlotGroup.set(k, (planBySlotGroup.get(k) ?? 0) + num(t.cost));
        }
      }
    }
  }

  type OrderDay = {
    user_id: number;
    kpi_group_id: number;
    tip: string;
    day: Date;
    amount: unknown;
    consignment: boolean;
  };
  const orderRows: OrderDay[] =
    userIds.length === 0
      ? []
      : await prisma.$queryRaw<OrderDay[]>`
    SELECT
      o.agent_id AS user_id,
      kgp.kpi_group_id,
      CASE WHEN o.order_type IN ('return', 'partial_return', 'return_by_order') THEN 'return' ELSE 'order' END AS tip,
      date_trunc('day', o.created_at AT TIME ZONE 'UTC') AS day,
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
    GROUP BY 1, 2, 3, 4
  `;

  const map = new Map<string, ZpKpiFact>();
  const rowKey = (r: ZpOccupancyRow, gid: number) =>
    `${r.slotId}:${r.userId ?? "v"}:${r.startedAt ?? "v"}:${gid}`;

  for (const row of rows) {
    for (const gid of groupIds) {
      map.set(rowKey(row, gid), {
        slotId: row.slotId,
        userId: row.userId,
        startedAt: row.startedAt,
        kpiGroupId: gid,
        plan: row.red ? 0 : (planBySlotGroup.get(pk(row.slotId, gid)) ?? 0),
        orderAmount: 0,
        returnAmount: 0,
        consignmentFact: 0
      });
    }
  }

  for (const row of rows) {
    if (row.userId == null || !row.startedAt) continue;
    const winFrom = Math.max(from.getTime(), Date.parse(row.startedAt));
    const winTo = Math.min(to.getTime(), row.endedAt ? Date.parse(row.endedAt) : to.getTime());
    for (const od of orderRows) {
      if (Number(od.user_id) !== row.userId) continue;
      const dayMs = new Date(od.day).getTime();
      if (dayMs < winFrom || dayMs >= winTo) continue;
      const cur = map.get(rowKey(row, Number(od.kpi_group_id)));
      if (!cur) continue;
      const amount = num(od.amount);
      if (od.tip === "return") cur.returnAmount += amount;
      else cur.orderAmount += amount;
      if (od.consignment) cur.consignmentFact += amount;
    }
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
    let nollash = 0;
    let kpi1 = 0;
    let kpi2 = 0;
    let kpi3 = 0;
    let kpi4 = 0;
    for (const line of r.lines) {
      const item = itemById.get(line.item_id);
      const name = (item?.name ?? "").trim();
      const label = `${item?.code ?? ""} ${name}`.toLowerCase();
      const amount = num(line.amount);
      if (label.includes("doroj") || label.includes("дорож") || label.includes("yo'l") || label.includes("yol ")) {
        dorojniy += amount;
      } else if (/ноллаш|nollash/i.test(name)) nollash += amount;
      else if (/^kpi\s*1$/i.test(name) || name === "KPI 1") kpi1 += amount;
      else if (/^kpi\s*2$/i.test(name) || name === "KPI 2") kpi2 += amount;
      else if (/^kpi\s*3$/i.test(name) || name === "KPI 3") kpi3 += amount;
      else if (/^kpi\s*4$/i.test(name) || name === "KPI 4") kpi4 += amount;
    }
    return {
      userId: r.user_id,
      oylik: num(r.gross),
      fixsa: num(r.base_salary),
      dorojniy,
      nollash,
      kpi1,
      kpi2,
      kpi3,
      kpi4
    };
  });
}
