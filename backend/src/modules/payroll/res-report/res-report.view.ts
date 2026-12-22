import {
  RES_KPI_CAP,
  RES_KPI_THRESHOLD,
  computeResKpiBonus,
  computeResSummary,
  indexSalesByAgent,
  resolveKpiCount
} from "./res-report.data.helpers";
import { buildMainLayout } from "./res-report.sheet-main.blocks";
import { round2 } from "./res-report.styles";
import type { ResManualOverrides, ResReportData } from "./res-report.types";
import type {
  ResAgentRowView,
  ResDeliveryView,
  ResGridView,
  ResKpiCell,
  ResPayrollView,
  ResReportView,
  ResTeamBlockView
} from "./res-report.view.types";

export type * from "./res-report.view.types";

function makeGridView(raw: { fix: number; road: number; nollash: number; kpi: number[]; totalKpi: number }, kpiCount: number): ResGridView {
  const kpi = Array.from({ length: kpiCount }, (_, i) => round2(raw.kpi[i] ?? 0));
  const fix = round2(raw.fix);
  const road = round2(raw.road);
  const nollash = round2(raw.nollash);
  const totalKpi = round2(raw.totalKpi);
  const itog = round2(fix + road + nollash + kpi.reduce((s, v) => s + v, 0) + totalKpi);
  return { fix, road, nollash, kpi, totalKpi, itog };
}

function makePayrollView(
  raw: { fix: number; road: number; kpi: number[] },
  worked: number,
  planWorkDays: number,
  pcts: number[],
  manual: ResManualOverrides,
  kpiCount: number
): { view: ResPayrollView; exactTotal: number } {
  const denom = planWorkDays > 0 ? planWorkDays : 0;
  const fxSum = denom ? (raw.fix / denom) * worked : 0;
  const roadSum = denom ? (raw.road / denom) * worked : 0;
  const kpiExact = Array.from({ length: kpiCount }, (_, i) => computeResKpiBonus(pcts[i] ?? 0, raw.kpi[i] ?? 0));
  const kpiSum = kpiExact.reduce((s, v) => s + v, 0);
  const exactTotal =
    fxSum + roadSum + (manual.nollash ?? 0) + kpiSum + (manual.obshiy ?? 0) + (manual.dopBonus ?? 0) + (manual.uchrBonus ?? 0);
  return {
    exactTotal,
    view: {
      fix: round2(fxSum),
      road: round2(roadSum),
      nollash: manual.nollash !== null ? round2(manual.nollash) : null,
      kpi: kpiExact.map(round2),
      obshiy: manual.obshiy !== null ? round2(manual.obshiy) : null,
      dopBonus: manual.dopBonus !== null ? round2(manual.dopBonus) : null,
      uchrBonus: manual.uchrBonus !== null ? round2(manual.uchrBonus) : null,
      oylik: round2(exactTotal)
    }
  };
}

/**
 * `ResReportData` dan veb-ko'rinish uchun tayyor JSON model quradi.
 * Barcha raqamlar `buildMainSheet` (`.xlsx`) bilan bir xil formulalar va yaxlitlashdan chiqadi.
 */
export function buildResReportView(data: ResReportData): ResReportView {
  const K = resolveKpiCount(data.teams);
  const layout = buildMainLayout(K);
  const firstKpiLabels = Array.from({ length: K }, (_, i) => data.teams[0]?.kpiLabels[i] || `KPI_${i + 1}`);

  const salesIdx = indexSalesByAgent(data.salesRows);
  const kirimByAgent = new Map<string, number>();
  for (const p of data.programPayments) {
    const key = p.agentCode.toLowerCase();
    kirimByAgent.set(key, (kirimByAgent.get(key) ?? 0) + p.amount);
  }

  const gPlan = new Array<number>(K).fill(0);
  const gOrd = new Array<number>(K).fill(0);
  const gRet = new Array<number>(K).fill(0);
  let gOkb = 0;
  let gAkb = 0;
  let gPayroll = 0;
  let gKirim = 0;
  let gDelivery = 0;

  let prevSig = "";
  const teams: ResTeamBlockView[] = [];
  const regionSet = new Set<string>();

  for (let ti = 0; ti < data.teams.length; ti++) {
    const team = data.teams[ti]!;
    regionSet.add(team.region);
    const kpiLabels = Array.from({ length: K }, (_, i) => team.kpiLabels[i] ?? "");
    const sig = kpiLabels.join("|");
    const showSeparator = ti === 0 || sig !== prevSig;
    const includePayrollLabelsInSep = showSeparator && ti > 0;
    if (showSeparator) prevSig = sig;

    const tPlan = new Array<number>(K).fill(0);
    const tOrd = new Array<number>(K).fill(0);
    const tRet = new Array<number>(K).fill(0);
    let tOkb = 0;
    let tAkb = 0;
    let tKirim = 0;
    let tAgPayroll = 0;
    let tDelivery = 0;

    const agents: ResAgentRowView[] = team.agents.map((ag, ai) => {
      const agg = ag.code ? salesIdx.get(ag.code.toLowerCase()) : undefined;
      const pcts = new Array<number>(K).fill(0);
      let sumP = 0;
      let sumO = 0;
      let sumR = 0;

      const kpis: ResKpiCell[] = Array.from({ length: K }, (_, i) => {
        const label = ag.kpiNames[i] ?? "";
        const plan = round2(ag.kpiPlans[i] ?? 0);
        const key = label.toLowerCase();
        const ord = label ? round2(agg?.ordersByKpi.get(key) ?? 0) : 0;
        const ret = label ? round2(agg?.returnsByKpi.get(key) ?? 0) : 0;
        const fact = round2(ord - ret);
        const pct = plan > 0 ? fact / plan : 0;
        pcts[i] = pct;
        sumP += plan;
        sumO += ord;
        sumR += ret;
        tPlan[i]! += plan;
        tOrd[i]! += ord;
        tRet[i]! += ret;
        return { label, plan, ord, ret, fact, pct };
      });

      const sumF = round2(sumO - sumR);
      const akb = agg?.akb ?? 0;
      tOkb += ag.okb;
      tAkb += akb;

      const pay = makePayrollView(ag.grid, ag.workedDays, data.planWorkDays, pcts, ag.manual, K);
      tAgPayroll += pay.exactTotal;

      const kirim = round2(ag.code ? (kirimByAgent.get(ag.code.toLowerCase()) ?? 0) : 0);
      tKirim += kirim;

      let delivery: ResDeliveryView | null = null;
      if (ag.expeditor) {
        const e = ag.expeditor;
        const totalExact = data.planWorkDays > 0 ? ((e.fix + e.road + e.plan) / data.planWorkDays) * e.workedDays : 0;
        tDelivery += totalExact;
        delivery = {
          userId: e.userId,
          name: e.name,
          workedDays: e.workedDays,
          fix: round2(e.fix),
          road: round2(e.road),
          plan: round2(e.plan),
          total: round2(totalExact)
        };
      }

      return {
        key: `${team.key}:ag:${ag.slotId ?? "ns"}:${ag.userId ?? "nu"}:${ai}`,
        slotId: ag.slotId,
        userId: ag.userId,
        code: ag.code,
        fullName: ag.fullName,
        branch: ag.branch,
        isVacant: ag.isVacant,
        isDismissed: ag.isDismissed,
        dailyAttendance: ag.dailyAttendance.slice(0, data.daysInMonth),
        workedDays: ag.workedDays,
        grid: makeGridView(ag.grid, K),
        kpis,
        total: { plan: round2(sumP), ord: round2(sumO), ret: round2(sumR), fact: sumF, pct: sumP > 0 ? sumF / sumP : 0 },
        okb: ag.okb,
        akb,
        payroll: pay.view,
        kirim,
        delivery
      };
    });

    const svrPcts = new Array<number>(K).fill(0);
    let stP = 0;
    let stO = 0;
    let stR = 0;
    const svrKpis: ResKpiCell[] = Array.from({ length: K }, (_, i) => {
      const plan = round2(tPlan[i] ?? 0);
      const ord = round2(tOrd[i] ?? 0);
      const ret = round2(tRet[i] ?? 0);
      const fact = round2(ord - ret);
      const pct = plan > 0 ? fact / plan : 0;
      svrPcts[i] = pct;
      stP += plan;
      stO += ord;
      stR += ret;
      gPlan[i]! += plan;
      gOrd[i]! += ord;
      gRet[i]! += ret;
      return { label: kpiLabels[i] ?? "", plan, ord, ret, fact, pct };
    });
    const stF = round2(stO - stR);

    const svrPay = makePayrollView(team.supervisor.grid, team.supervisor.workedDays, data.planWorkDays, svrPcts, team.supervisor.manual, K);
    const teamRasxod = round2(tAgPayroll + svrPay.exactTotal + tDelivery);
    const rasxodPct = tKirim > 0 ? teamRasxod / tKirim : 0;

    gOkb += tOkb;
    gAkb += tAkb;
    gPayroll += tAgPayroll + svrPay.exactTotal;
    gKirim += tKirim;
    gDelivery += tDelivery;

    teams.push({
      key: team.key,
      region: team.region,
      branch: team.branch,
      label: team.label,
      kpiLabels,
      showSeparator,
      includePayrollLabelsInSep,
      agents,
      supervisor: {
        slotId: team.supervisor.slotId,
        userId: team.supervisor.userId,
        code: team.supervisor.code,
        fullName: team.supervisor.fullName,
        branch: team.supervisor.branch,
        dailyAttendance: team.supervisor.dailyAttendance.slice(0, data.daysInMonth),
        workedDays: team.supervisor.workedDays,
        grid: makeGridView(team.supervisor.grid, K),
        kpis: svrKpis,
        total: { plan: round2(stP), ord: round2(stO), ret: round2(stR), fact: stF, pct: stP > 0 ? stF / stP : 0 },
        okb: tOkb,
        akb: tAkb,
        payroll: svrPay.view,
        kirim: round2(tKirim),
        rasxodPct,
        deliveryTotal: round2(tDelivery)
      },
      teamRasxod
    });
  }

  let gtP = 0;
  let gtO = 0;
  let gtR = 0;
  const grandKpis = Array.from({ length: K }, (_, i) => {
    const plan = round2(gPlan[i] ?? 0);
    const ord = round2(gOrd[i] ?? 0);
    const ret = round2(gRet[i] ?? 0);
    const fact = round2(ord - ret);
    gtP += plan;
    gtO += ord;
    gtR += ret;
    return { plan, ord, ret, fact, pct: plan > 0 ? fact / plan : 0 };
  });
  const gtF = round2(gtO - gtR);
  const payrollR = round2(gPayroll);
  const deliveryR = round2(gDelivery);
  const kirimR = round2(gKirim);
  const rasxodR = round2(payrollR + deliveryR);

  return {
    tenantName: data.tenantName,
    timeZone: data.timeZone,
    year: data.year,
    month: data.month,
    daysInMonth: data.daysInMonth,
    reportDateYmd: data.reportDateYmd,
    mainSheetName: data.mainSheetName,
    planWorkDays: data.planWorkDays,
    elapsedWorkDays: data.elapsedWorkDays,
    kpiThreshold: RES_KPI_THRESHOLD,
    kpiCap: RES_KPI_CAP,
    branches: data.branches,
    regions: [...regionSet],
    firstKpiLabels,
    layout: {
      kpiCount: layout.kpiCount,
      lastCol: layout.lastCol,
      grid: layout.grid,
      kpiBlocks: layout.kpiBlocks.map(({ idx, plan, ord, ret, fact, pct, bonusCol, gridCol }) => ({
        idx, plan, ord, ret, fact, pct, bonusCol, gridCol
      })),
      total: layout.total,
      clients: layout.clients,
      payroll: {
        fix: layout.payroll.fix,
        road: layout.payroll.road,
        nollash: layout.payroll.nollash,
        kpi: layout.payroll.kpi,
        obshiy: layout.payroll.obshiy,
        dop: layout.payroll.dop,
        uchr: layout.payroll.uchr,
        oylik: layout.payroll.oylik
      },
      cash: layout.cash,
      delivery: layout.delivery,
      blocks: layout.blocks
    },
    teams,
    grand: {
      kpis: grandKpis,
      total: { plan: round2(gtP), ord: round2(gtO), ret: round2(gtR), fact: gtF, pct: gtP > 0 ? gtF / gtP : 0 },
      okb: gOkb,
      akb: gAkb,
      payroll: payrollR,
      kirim: kirimR,
      rasxod: rasxodR,
      rasxodPct: kirimR > 0 ? rasxodR / kirimR : 0,
      delivery: deliveryR
    },
    summary: computeResSummary(data),
    generatedAtIso: data.generatedAtIso
  };
}
