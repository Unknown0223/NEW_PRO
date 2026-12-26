import { branchMatchKey } from "../../tenant-settings/branch-display.pure";
import type { BranchDto, TerritoryNodeDto } from "../../tenant-settings/tenant-settings.types";
import type {
  ResAgentRow,
  ResPlanBlock,
  ResReportData,
  ResSalaryGrid,
  ResSalesRow,
  ResSummaryMetrics,
  ResTeamBlock
} from "./res-report.types";
import { round2 } from "./res-report.styles";

export const EMPTY_GRID: ResSalaryGrid = { fix: 0, road: 0, nollash: 0, kpi: [], totalKpi: 0 };

export const RES_KPI_THRESHOLD = 0.609;
export const RES_KPI_CAP = 1.2;

export const DEFAULT_FALLBACK_CATEGORIES = [
  "Ejednevka", "VLAJNIY", "JENSKIY", "LIPUCHKA", "TRUSIK", "GIGA", "Bebelis trusik", "CHIKAKO MEGA", "POLKA"
];

export const DEFAULT_FALLBACK_PRICE_TYPES = ["Консигнация", "NAXT"];

export function resolveKpiCount(teams: ResTeamBlock[]): number {
  let max = 0;
  const scan = <T,>(arr: T[], active: (v: T) => boolean) => {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (active(arr[i]!)) { if (i + 1 > max) max = i + 1; break; }
    }
  };
  for (const t of teams) {
    scan(t.kpiLabels, (s) => (s ?? "").trim() !== "");
    for (const a of t.agents) {
      scan(a.kpiNames, (s) => (s ?? "").trim() !== "");
      scan(a.kpiPlans, (n) => (n ?? 0) !== 0);
    }
  }
  return Math.max(1, max);
}

export function fullNameOf(u: {
  first_name?: string | null;
  last_name?: string | null;
  name?: string | null;
}): string {
  const combined = [u.last_name, u.first_name].filter((x) => x && x.trim()).join(" ").trim();
  return combined || (u.name ?? "").trim() || "—";
}

/** `KPI` bonus formulasi: `pct < 60.9% → 0; aks holda MIN(pct, 120%) * baseKpi`. */
export function computeResKpiBonus(pct: number, baseKpi: number): number {
  if (!Number.isFinite(pct) || !Number.isFinite(baseKpi) || baseKpi <= 0) return 0;
  if (pct < RES_KPI_THRESHOLD) return 0;
  return Math.min(pct, RES_KPI_CAP) * baseKpi;
}

/** Filial nomidan region (`Vodiy`, `Voha` yoki territory daraxti ildizi) aniqlash. */
export function buildBranchRegionLookup(
  branches: BranchDto[],
  territoryNodes: TerritoryNodeDto[]
): Map<string, string> {
  const terrToRoot = new Map<string, string>();
  const walk = (node: TerritoryNodeDto, rootName: string) => {
    terrToRoot.set(branchMatchKey(node.name), rootName);
    for (const ch of node.children ?? []) walk(ch, rootName);
  };
  for (const root of territoryNodes) walk(root, root.name);

  const out = new Map<string, string>();
  for (const b of branches) {
    const key = branchMatchKey(b.name);
    let region: string | undefined;
    for (const t of b.territories ?? []) {
      const hit = terrToRoot.get(branchMatchKey(t));
      if (hit) {
        region = hit;
        break;
      }
    }
    if (!region && b.territory) region = terrToRoot.get(branchMatchKey(b.territory));
    if (region) out.set(key, region);
  }
  return out;
}

export function resolveRegionForBranch(branch: string, lookup: Map<string, string>): string {
  const hit = lookup.get(branchMatchKey(branch));
  if (hit) return hit;
  return "Umumiy";
}

/**
 * `SAVDO_PLAN` qatori uchun KPI guruh nomini agent kesimida aniqlash.
 * Bir filialda 2 xil jamoa bo'lsa (masalan Namangan 1 va Namangan 2),
 * avval aynan agentga biriktirilgan KPI guruhlar bilan kesishma olinadi.
 */
export function resolveRowKpiGroup(opts: {
  agentGroupIds: number[];
  productGroupIds: number[];
  groupNameById: Map<number, string>;
  branchFallbackGroupIds?: number[];
}): string {
  const { agentGroupIds, productGroupIds, groupNameById, branchFallbackGroupIds } = opts;
  if (productGroupIds.length === 0) return "";
  const prodSet = new Set(productGroupIds);
  for (const gid of agentGroupIds) {
    if (prodSet.has(gid)) {
      const name = groupNameById.get(gid);
      if (name) return name;
    }
  }
  if (branchFallbackGroupIds) {
    for (const gid of branchFallbackGroupIds) {
      if (prodSet.has(gid)) {
        const name = groupNameById.get(gid);
        if (name) return name;
      }
    }
  }
  return groupNameById.get(productGroupIds[0]!) ?? "";
}

/** `KASSA!D3` uchun naqd to'lov nomini tanlash (`Naxt` ustun). */
export function detectCashPaymentLabel(paymentTypes: string[]): string {
  const exact = paymentTypes.find((p) => p.trim().toLowerCase() === "naxt");
  if (exact) return exact.trim();
  const fuzzy = paymentTypes.find((p) => /^(na[xq]d|naxt|нал)/i.test(p.trim()));
  return fuzzy?.trim() || "Naxt";
}

/** `PayrollItem` nomlari/kodlarini РЕС ustunlariga moslash (`kpiByIndex` istalgan `KPI 1..N` ni qamraydi). */
export function matchResPayrollItemIds(
  items: Array<{ id: number; name: string; code: string | null }>
): Record<"road" | "nollash" | "kpi1" | "kpi2" | "kpi3" | "kpi4" | "total" | "dop" | "uchr", number | null> & {
  kpiByIndex: Map<number, number>;
} {
  const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const find = (preds: Array<(n: string, c: string) => boolean>): number | null => {
    for (const it of items) {
      const n = norm(it.name);
      const c = norm(it.code);
      if (preds.some((p) => p(n, c))) return it.id;
    }
    return null;
  };
  const kpiByIndex = new Map<number, number>();
  for (const it of items) {
    const n = norm(it.name);
    const c = norm(it.code);
    const m = c.match(/^kpi[_\s-]?(\d+)$/) ?? n.match(/^kpi[_\s-]?(\d+)$/);
    if (m) {
      const idx = Number(m[1]) - 1;
      if (idx >= 0 && !kpiByIndex.has(idx)) kpiByIndex.set(idx, it.id);
    }
  }
  return {
    road: find([(n, c) => c === "road" || n.includes("дорож") || n.includes("dorojn") || n.includes("yo'l")]),
    nollash: find([(n, c) => c === "nollash" || n.includes("ноллаш") || n.includes("nollash")]),
    kpi1: kpiByIndex.get(0) ?? null,
    kpi2: kpiByIndex.get(1) ?? null,
    kpi3: kpiByIndex.get(2) ?? null,
    kpi4: kpiByIndex.get(3) ?? null,
    kpiByIndex,
    total: find([(n, c) => c === "total" || n.includes("общий kpi") || n === "total%"]),
    dop: find([(n, c) => c === "dop" || n.includes("доп бонус") || n.includes("dop bonus")]),
    uchr: find([(n, c) => c === "uchr" || n.includes("учр бонус") || n.includes("uchr bonus")])
  };
}

/** `SAVDO_PLAN` qatorlarida birinchi `(agentCode, clientCode)` zakaz qatorlarini belgilash. */
export function markFirstActiveClientOrders(rows: ResSalesRow[]): void {
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.orderType !== "Заказ" || !r.agentCode || !r.clientCode) {
      r.isFirstActiveClientOrder = false;
      continue;
    }
    const key = `${r.agentCode}\u0000${r.clientCode}`;
    if (seen.has(key)) {
      r.isFirstActiveClientOrder = false;
    } else {
      seen.add(key);
      r.isFirstActiveClientOrder = true;
    }
  }
}

/** `PLAN` varag'i uchun jamoalarni regionlar bo'yicha guruhlash. */
export function buildPlanBlocks(teams: ResTeamBlock[]): ResPlanBlock[] {
  const byRegion = new Map<string, ResTeamBlock[]>();
  for (const t of teams) {
    const arr = byRegion.get(t.region) ?? [];
    arr.push(t);
    byRegion.set(t.region, arr);
  }
  const K = resolveKpiCount(teams);
  const out: ResPlanBlock[] = [];
  for (const [region, list] of byRegion) {
    const firstLabels = list[0]?.kpiLabels ?? [];
    const kpiHeaders = Array.from({ length: K }, (_, i) => firstLabels[i] || `KPI_${i + 1}`);
    out.push({
      region,
      kpiHeaders,
      teams: list.map((t) => ({
        branch: t.branch,
        agents: t.agents.map((a) => ({
          code: a.code,
          fullName: a.fullName,
          plans: Array.from({ length: K }, (_, i) => a.kpiPlans[i] ?? 0)
        })),
        supervisor: { code: t.supervisor.code, fullName: t.supervisor.fullName }
      }))
    });
  }
  return out;
}

/** Agentning `SAVDO_PLAN` bo'yicha zakaz/vazvrat agregati (kesh qiymatlar uchun). */
export type AgentFactAgg = {
  ordersByKpi: Map<string, number>;
  returnsByKpi: Map<string, number>;
  akb: number;
};

export function indexSalesByAgent(salesRows: ResSalesRow[]): Map<string, AgentFactAgg> {
  const map = new Map<string, AgentFactAgg>();
  const get = (code: string): AgentFactAgg => {
    const key = code.toLowerCase();
    let a = map.get(key);
    if (!a) {
      a = { ordersByKpi: new Map(), returnsByKpi: new Map(), akb: 0 };
      map.set(key, a);
    }
    return a;
  };
  for (const r of salesRows) {
    if (!r.agentCode) continue;
    const agg = get(r.agentCode);
    const kpiKey = r.kpiGroup.toLowerCase();
    if (r.orderType === "Заказ") {
      agg.ordersByKpi.set(kpiKey, (agg.ordersByKpi.get(kpiKey) ?? 0) + r.amount);
      if (r.isFirstActiveClientOrder) agg.akb += 1;
    } else if (r.orderType.startsWith("Возврат")) {
      agg.returnsByKpi.set(kpiKey, (agg.returnsByKpi.get(kpiKey) ?? 0) + Math.abs(r.amount));
    }
  }
  return map;
}

export function isReturnType(orderType: string): boolean {
  return orderType.startsWith("Возврат");
}

export function sameTeamKpiLabels(a: ResAgentRow[], b: ResAgentRow[]): boolean {
  const sig = (rows: ResAgentRow[]) => {
    const names = [...(rows[0]?.kpiNames ?? [])];
    while (names.length && !names[names.length - 1]?.trim()) names.pop();
    return names.join("|");
  };
  return sig(a) === sig(b);
}

/** Telegram izohi va API javobi uchun umumiy yig'indi ko'rsatkichlar. */
export function computeResSummary(data: ResReportData): ResSummaryMetrics {
  const salesIdx = indexSalesByAgent(data.salesRows);
  const kirimByAgent = new Map<string, number>();
  for (const p of data.programPayments) {
    kirimByAgent.set(p.agentCode.toLowerCase(), (kirimByAgent.get(p.agentCode.toLowerCase()) ?? 0) + p.amount);
  }
  const denom = data.planWorkDays > 0 ? data.planWorkDays : 0;
  let agentCount = 0;
  let vacantCount = 0;
  let totalPlan = 0;
  let totalOrders = 0;
  let totalReturns = 0;
  let totalKirim = 0;
  let totalPayroll = 0;
  let totalDeliveryPayroll = 0;

  const K = resolveKpiCount(data.teams);
  for (const team of data.teams) {
    const teamPlans = new Array<number>(K).fill(0);
    const teamOrders = new Array<number>(K).fill(0);
    const teamReturns = new Array<number>(K).fill(0);

    for (const ag of team.agents) {
      agentCount += 1;
      if (ag.isVacant) vacantCount += 1;
      const agg = ag.code ? salesIdx.get(ag.code.toLowerCase()) : undefined;
      let agSalary =
        (denom ? (ag.grid.fix / denom) * ag.workedDays : 0) +
        (denom ? (ag.grid.road / denom) * ag.workedDays : 0) +
        (ag.manual.nollash ?? 0) +
        (ag.manual.obshiy ?? 0) +
        (ag.manual.dopBonus ?? 0) +
        (ag.manual.uchrBonus ?? 0);

      for (let i = 0; i < K; i++) {
        const lbl = (ag.kpiNames[i] ?? "").toLowerCase();
        const plan = ag.kpiPlans[i] ?? 0;
        const ord = lbl ? (agg?.ordersByKpi.get(lbl) ?? 0) : 0;
        const ret = lbl ? (agg?.returnsByKpi.get(lbl) ?? 0) : 0;
        const fact = ord - ret;
        const pct = plan > 0 ? fact / plan : 0;
        agSalary += computeResKpiBonus(pct, ag.grid.kpi[i] ?? 0);
        teamPlans[i]! += plan;
        teamOrders[i]! += ord;
        teamReturns[i]! += ret;
      }
      totalPayroll += agSalary;
      if (ag.code) totalKirim += kirimByAgent.get(ag.code.toLowerCase()) ?? 0;
      if (ag.expeditor) {
        const e = ag.expeditor;
        totalDeliveryPayroll += denom ? ((e.fix + e.road + e.plan) / denom) * e.workedDays : 0;
      }
    }

    const svr = team.supervisor;
    let svrSalary =
      (denom ? (svr.grid.fix / denom) * svr.workedDays : 0) +
      (denom ? (svr.grid.road / denom) * svr.workedDays : 0) +
      (svr.manual.nollash ?? 0) +
      (svr.manual.obshiy ?? 0) +
      (svr.manual.dopBonus ?? 0) +
      (svr.manual.uchrBonus ?? 0);
    for (let i = 0; i < K; i++) {
      const fact = teamOrders[i]! - teamReturns[i]!;
      const pct = teamPlans[i]! > 0 ? fact / teamPlans[i]! : 0;
      svrSalary += computeResKpiBonus(pct, svr.grid.kpi[i] ?? 0);
      totalPlan += teamPlans[i]!;
      totalOrders += teamOrders[i]!;
      totalReturns += teamReturns[i]!;
    }
    totalPayroll += svrSalary;
  }

  let dailySales = 0;
  for (const r of data.salesRows) {
    if (r.dateYmd === data.reportDateYmd && r.orderType === "Заказ") dailySales += r.amount;
  }
  let dailyProgramCash = 0;
  for (const p of data.programPayments) {
    if (p.dateYmd === data.reportDateYmd) dailyProgramCash += p.amount;
  }
  let dailyCashDesk = 0;
  for (const p of data.cashDeskPayments) {
    if (p.dateYmd === data.reportDateYmd) dailyCashDesk += p.amount;
  }
  let totalDebt = 0;
  for (const d of data.debtRows) totalDebt += Math.abs(d.balance);

  const totalFact = totalOrders - totalReturns;
  return {
    year: data.year,
    month: data.month,
    sheetName: data.mainSheetName,
    reportDateYmd: data.reportDateYmd,
    planWorkDays: data.planWorkDays,
    elapsedWorkDays: data.elapsedWorkDays,
    teamCount: data.teams.length,
    agentCount,
    vacantCount,
    totalPlan: round2(totalPlan),
    totalOrders: round2(totalOrders),
    totalReturns: round2(totalReturns),
    totalFact: round2(totalFact),
    factPct: totalPlan > 0 ? totalFact / totalPlan : 0,
    totalKirim: round2(totalKirim),
    totalPayroll: round2(totalPayroll),
    totalDeliveryPayroll: round2(totalDeliveryPayroll),
    totalDebt: round2(totalDebt),
    dailySales: round2(dailySales),
    dailyProgramCash: round2(dailyProgramCash),
    dailyCashDesk: round2(dailyCashDesk),
    salesRowCount: data.salesRows.length,
    paymentRowCount: data.programPayments.length
  };
}
