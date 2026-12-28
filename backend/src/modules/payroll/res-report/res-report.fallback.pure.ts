import { RES_PRIMARY_KPI_GROUP_NAMES, resExcelProductBindings } from "../payroll.res-kpi-map.pure";
import { RES_ROLE_DEFAULTS } from "../payroll.preset.pure";
import type { ResSalaryGrid } from "./res-report.types";

export type ResPlanRow = {
  kpi_group_id: number;
  targets: Array<{ user_id: number; work_slot_id: number | null; cost: unknown }>;
};

export function startedInsideReportMonth(
  at: Date | null | undefined,
  range: { from: Date; to: Date }
): boolean {
  if (!at) return false;
  const t = at.getTime();
  return t >= range.from.getTime() && t < range.to.getTime();
}

export function resolveResAgentCode(opts: {
  slotCode?: string | null;
  userCode?: string | null;
  userId?: number | null;
  slotCodes: Set<string>;
}): string {
  const slot = opts.slotCode?.trim() ?? "";
  if (slot) return slot;
  const user = opts.userCode?.trim() ?? "";
  if (user && !opts.slotCodes.has(user)) return user;
  return opts.userId ? `U${opts.userId}` : user;
}

export function fallbackResProductGroupIds(
  dbGroupIds: number[],
  sku: string,
  skuToGroupId: Map<string, number>
): number[] {
  if (dbGroupIds.length > 0) return dbGroupIds;
  const gid = skuToGroupId.get(sku.trim());
  return gid ? [gid] : [];
}

export function resolveResReportKpiGroupIds(assignedIds: number[], primaryIds: number[]): number[] {
  return primaryIds.length > 0 ? [...primaryIds] : assignedIds;
}

export function fallbackResSalaryGrid(
  grid: ResSalaryGrid,
  role: string,
  kpiCount: number
): ResSalaryGrid {
  const empty =
    grid.fix === 0 &&
    grid.road === 0 &&
    grid.nollash === 0 &&
    grid.totalKpi === 0 &&
    grid.kpi.every((n) => !n);
  if (!empty) return grid;
  const def = RES_ROLE_DEFAULTS[role];
  if (!def) return grid;
  const kpiKeys = ["kpi1", "kpi2", "kpi3", "kpi4"] as const;
  return {
    fix: def.base,
    road: def.parts.road ?? 0,
    nollash: def.parts.nollash ?? 0,
    kpi: Array.from({ length: kpiCount }, (_, i) => def.parts[kpiKeys[i] ?? ""] ?? 0),
    totalKpi: def.parts.total ?? 0
  };
}

export function resPlanCostSum(plans: ResPlanRow[]): number {
  let sum = 0;
  for (const p of plans) for (const t of p.targets) sum += Number(t.cost ?? 0);
  return sum;
}

export function pickResPlanRows<T extends ResPlanRow>(
  current: T[],
  prior: Array<{ year: number; month: number; plans: T[] }>
): T[] {
  if (resPlanCostSum(current) > 0) return current;
  const ranked = [...prior].sort((a, b) => b.year - a.year || b.month - a.month);
  for (const row of ranked) {
    if (resPlanCostSum(row.plans) > 0) return row.plans;
  }
  return current;
}

export function primaryResKpiGroupIds(groups: Array<{ id: number; name: string }>): number[] {
  const byName = new Map(groups.map((g) => [g.name.trim(), g.id]));
  return RES_PRIMARY_KPI_GROUP_NAMES.map((n) => byName.get(n)).filter(
    (id): id is number => id != null
  );
}

export function buildResSkuGroupIndex(
  groups: Array<{ id: number; name: string }>
): Map<string, number> {
  const byName = new Map(groups.map((g) => [g.name.trim(), g.id]));
  const out = new Map<string, number>();
  for (const [name, codes] of resExcelProductBindings()) {
    const gid = byName.get(name);
    if (!gid) continue;
    for (const sku of codes) out.set(sku, gid);
  }
  return out;
}
