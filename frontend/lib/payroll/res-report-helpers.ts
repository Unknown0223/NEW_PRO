import type {
  FilteredResView,
  FilteredTeamView,
  ResExpandState,
  ResFilterParams,
  ResKpiTotals,
  ResReportView
} from "./res-report-types";

export function isKpiExpanded(exp: ResExpandState, idx: number): boolean {
  return Boolean(exp.kpi[idx]);
}

export function isAllExpanded(exp: ResExpandState, kpiCount: number): boolean {
  if (!exp.attendance || !exp.grid || !exp.total || !exp.clients || !exp.payroll || !exp.delivery) return false;
  for (let i = 0; i < kpiCount; i++) if (!exp.kpi[i]) return false;
  return true;
}

export function buildAllExpanded(kpiCount: number, value: boolean): ResExpandState {
  const kpi: Record<number, boolean> = {};
  for (let i = 0; i < kpiCount; i++) kpi[i] = value;
  return { attendance: value, grid: value, kpi, total: value, clients: value, payroll: value, delivery: value };
}

export function countVisibleDataCols(exp: ResExpandState, kpiCount: number, daysInMonth: number): { visible: number; total: number } {
  const fixed = 3 + 1 + 2; // A:C, AL, KIRIM+RASXOD
  const att = 1 + (exp.attendance ? daysInMonth : 0);
  const grid = 1 + (exp.grid ? 4 + kpiCount : 0);
  let kpi = 0;
  for (let i = 0; i < kpiCount; i++) kpi += 1 + (exp.kpi[i] ? 4 : 0);
  const tot = 1 + (exp.total ? 4 : 0);
  const cli = 1 + (exp.clients ? 1 : 0);
  const pay = 2 + (exp.payroll ? 5 + kpiCount : 0);
  const del = 1 + (exp.delivery ? 5 : 0);
  const total = fixed + (1 + daysInMonth) + (5 + kpiCount) + kpiCount * 5 + 5 + 2 + (7 + kpiCount) + 6;
  return { visible: fixed + att + grid + kpi + tot + cli + pay + del, total };
}

export function excelColLetter(n: number): string {
  let num = n;
  let s = "";
  while (num > 0) {
    const r = (num - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    num = Math.floor((num - 1) / 26);
  }
  return s;
}

const r2 = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);

/** Client-side filtering (branch / region / search / vacant) with recomputed totals & separator rows. */
export function filterAndAggregateResView(view: ResReportView, f: ResFilterParams): FilteredResView {
  const totalAgents = view.teams.reduce((s, t) => s + t.agents.length, 0);
  const q = f.query.trim().toLowerCase();
  const hasBranches = f.branches.length > 0;
  const hasRegion = Boolean(f.region);
  const isFiltered = hasBranches || hasRegion || Boolean(q) || f.onlyVacant;
  if (!isFiltered) {
    return {
      teams: view.teams.map((t) => ({ ...t, partialMatch: false })),
      grand: view.grand,
      isFiltered: false,
      matchedAgents: totalAgents,
      totalAgents
    };
  }

  const branchSet = new Set(f.branches);
  const K = view.layout.kpiCount;
  const gPlan = new Array<number>(K).fill(0);
  const gOrd = new Array<number>(K).fill(0);
  const gRet = new Array<number>(K).fill(0);
  let gOkb = 0;
  let gAkb = 0;
  let gPayroll = 0;
  let gKirim = 0;
  let gDelivery = 0;
  let matchedAgents = 0;
  let prevSig = "";
  const teams: FilteredTeamView[] = [];

  for (const team of view.teams) {
    if (hasBranches && !branchSet.has(team.branch)) continue;
    if (hasRegion && team.region !== f.region) continue;

    const svrMatch =
      !f.onlyVacant &&
      Boolean(q) &&
      (team.supervisor.fullName.toLowerCase().includes(q) ||
        team.supervisor.code.toLowerCase().includes(q) ||
        team.branch.toLowerCase().includes(q));

    const agents = team.agents.filter((ag) => {
      if (f.onlyVacant && !ag.isVacant) return false;
      if (!q || svrMatch) return true;
      return (
        ag.fullName.toLowerCase().includes(q) ||
        ag.code.toLowerCase().includes(q) ||
        ag.branch.toLowerCase().includes(q) ||
        (ag.delivery?.name.toLowerCase().includes(q) ?? false)
      );
    });

    if (agents.length === 0 && !svrMatch) continue;
    const partialMatch = agents.length !== team.agents.length;
    matchedAgents += agents.length;

    const sig = team.kpiLabels.join("|");
    const showSeparator = teams.length === 0 || sig !== prevSig;
    const includePayrollLabelsInSep = showSeparator && teams.length > 0;
    if (showSeparator) prevSig = sig;

    if (partialMatch) {
      for (const ag of agents) {
        for (let i = 0; i < K; i++) {
          gPlan[i]! += ag.kpis[i]?.plan ?? 0;
          gOrd[i]! += ag.kpis[i]?.ord ?? 0;
          gRet[i]! += ag.kpis[i]?.ret ?? 0;
        }
        gOkb += ag.okb;
        gAkb += ag.akb;
        gPayroll += ag.payroll.oylik;
        gKirim += ag.kirim;
        gDelivery += ag.delivery?.total ?? 0;
      }
    } else {
      for (let i = 0; i < K; i++) {
        gPlan[i]! += team.supervisor.kpis[i]?.plan ?? 0;
        gOrd[i]! += team.supervisor.kpis[i]?.ord ?? 0;
        gRet[i]! += team.supervisor.kpis[i]?.ret ?? 0;
      }
      gOkb += team.supervisor.okb;
      gAkb += team.supervisor.akb;
      gPayroll += team.agents.reduce((s, a) => s + a.payroll.oylik, 0) + team.supervisor.payroll.oylik;
      gKirim += team.supervisor.kirim;
      gDelivery += team.supervisor.deliveryTotal;
    }

    teams.push({ ...team, showSeparator, includePayrollLabelsInSep, agents, partialMatch });
  }

  let gtP = 0;
  let gtO = 0;
  let gtR = 0;
  const kpis: ResKpiTotals[] = Array.from({ length: K }, (_, i) => {
    const plan = r2(gPlan[i] ?? 0);
    const ord = r2(gOrd[i] ?? 0);
    const ret = r2(gRet[i] ?? 0);
    const fact = r2(ord - ret);
    gtP += plan;
    gtO += ord;
    gtR += ret;
    return { plan, ord, ret, fact, pct: plan > 0 ? fact / plan : 0 };
  });
  const gtF = r2(gtO - gtR);
  const payroll = r2(gPayroll);
  const delivery = r2(gDelivery);
  const kirim = r2(gKirim);
  const rasxod = r2(payroll + delivery);

  return {
    teams,
    grand: {
      kpis,
      total: { plan: r2(gtP), ord: r2(gtO), ret: r2(gtR), fact: gtF, pct: gtP > 0 ? gtF / gtP : 0 },
      okb: gOkb,
      akb: gAkb,
      payroll,
      kirim,
      rasxod,
      rasxodPct: kirim > 0 ? rasxod / kirim : 0,
      delivery
    },
    isFiltered: true,
    matchedAgents,
    totalAgents
  };
}

export function fmtResMoney(v: number | null | undefined, showDashOnZero = true): string {
  if (v == null || !Number.isFinite(v)) return "";
  const rounded = Math.round(v);
  if (rounded === 0 && showDashOnZero) return "—";
  return rounded.toLocaleString("ru-RU").replace(/\u00A0/g, " ");
}

export function fmtResInt(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "0";
  return Math.round(v).toLocaleString("ru-RU").replace(/\u00A0/g, " ");
}

export function fmtResPct(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "0%";
  return `${Math.round(v * 100)}%`;
}

export function fmtResDay(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "";
  return Number.isInteger(v) ? String(v) : String(r2(v));
}
