import type ExcelJS from "exceljs";
import { indexSalesByAgent } from "./res-report.data.helpers";
import { countMonSatDays } from "./res-report.settings.pure";
import { registerMainBlockNames, type MainSheetLayout } from "./res-report.sheet-main.blocks";
import {
  configureMainColumns,
  sumCells,
  writeMainHeaders,
  writeSeparatorRow,
  writeTopTotalsRow,
  type GrandTotals
} from "./res-report.sheet-main.layout";
import {
  addMainConditionalFormatting,
  styleDataRow,
  writeAttendanceCells,
  writeBaseGrid,
  writeEarnedPayroll
} from "./res-report.sheet-main.rows";
import {
  FMT_DAY,
  FMT_INT,
  FMT_MONEY,
  FMT_PCT,
  RES_COLORS,
  alignSpec,
  fx,
  quoteSheet,
  round2,
  safeText
} from "./res-report.styles";
import type { ResReportData, ResSupervisorRow } from "./res-report.types";

const KIRIM_SHEET = quoteSheet("KIRIM SUMMALARI ");

export type MainSheetRanges = {
  /** `true` — 6 varaqli kitob (`PLAN!`, `SAVDO_PLAN!`, `KIRIM SUMMALARI !` formulalari); `false` — faqat 1 varaq (to'g'ridan-to'g'ri qiymatlar). */
  linkHelpers: boolean;
  salesLastRow: number;
  hasSales: boolean;
  planLastRow: number;
  hasPlan: boolean;
  payLastRow: number;
  hasPay: boolean;
};

/** Asosiy `<OY_YIL>` (yoki `NOYABR_2026`) varag'ini dinamik bloklar bilan qurish. */
export function buildMainSheet(
  wb: ExcelJS.Workbook,
  data: ResReportData,
  layout: MainSheetLayout,
  ranges: MainSheetRanges
): void {
  const ws = wb.addWorksheet(data.mainSheetName, {
    views: [{ state: "frozen", xSplit: 3, ySplit: 3, showGridLines: true }],
    properties: {
      tabColor: { argb: RES_COLORS.tabMain },
      outlineLevelCol: 1,
      outlineProperties: { summaryRight: true, summaryBelow: true }
    },
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const K = layout.kpiCount;
  const { kpiBlocks, total, clients, payroll, cash, delivery } = layout;

  configureMainColumns(ws, layout);
  const firstLabels = Array.from({ length: K }, (_, i) => data.teams[0]?.kpiLabels[i] || `KPI_${i + 1}`);
  writeMainHeaders(ws, layout, firstLabels, data.daysInMonth);

  const salesIdx = indexSalesByAgent(data.salesRows);
  const kirimByAgent = new Map<string, number>();
  for (const p of data.programPayments) {
    const k = p.agentCode.toLowerCase();
    kirimByAgent.set(k, (kirimByAgent.get(k) ?? 0) + p.amount);
  }

  const grand: GrandTotals = {
    plan: new Array<number>(K).fill(0),
    ord: new Array<number>(K).fill(0),
    ret: new Array<number>(K).fill(0),
    okb: 0, akb: 0, payroll: 0, kirim: 0, delivery: 0
  };
  const svrRows: number[] = [];
  let row = 4;
  let prevKpiSig = "";

  const writeTotalKpiRow = (r: number, sumP: number, sumO: number, sumR: number) => {
    const sumF = round2(sumO - sumR);
    ws.getCell(`${total.plan}${r}`).value = fx(sumCells(kpiBlocks.map((kb) => `${kb.plan}${r}`)), round2(sumP));
    ws.getCell(`${total.ord}${r}`).value = fx(sumCells(kpiBlocks.map((kb) => `${kb.ord}${r}`)), round2(sumO));
    ws.getCell(`${total.ret}${r}`).value = fx(sumCells(kpiBlocks.map((kb) => `${kb.ret}${r}`)), round2(sumR));
    ws.getCell(`${total.fact}${r}`).value = fx(`${total.ord}${r}-${total.ret}${r}`, sumF);
    ws.getCell(`${total.pct}${r}`).value = fx(`IFERROR(${total.fact}${r}/${total.plan}${r},0)`, sumP > 0 ? sumF / sumP : 0);
    for (const col of [total.plan, total.ord, total.ret, total.fact]) ws.getCell(`${col}${r}`).numFmt = FMT_MONEY;
    ws.getCell(`${total.pct}${r}`).numFmt = FMT_PCT;
  };

  for (let ti = 0; ti < data.teams.length; ti++) {
    const team = data.teams[ti]!;
    const sig = Array.from({ length: K }, (_, i) => team.kpiLabels[i] ?? "").join("|");
    if (ti === 0 || sig !== prevKpiSig) {
      writeSeparatorRow(ws, layout, row, team.kpiLabels, row + 1, ti > 0);
      row++;
      prevKpiSig = sig;
    }

    const firstAgRow = row;
    const tPlan = new Array<number>(K).fill(0);
    const tOrd = new Array<number>(K).fill(0);
    const tRet = new Array<number>(K).fill(0);
    let tOkb = 0;
    let tAkb = 0;
    let tKirim = 0;
    let tAgPayroll = 0;
    let tDelivery = 0;

    for (const ag of team.agents) {
      const r = row++;
      styleDataRow(ws, layout, r, false);
      ws.getCell(`A${r}`).value = safeText(ag.code);
      ws.getCell(`B${r}`).value = safeText(ag.fullName);
      ws.getCell(`C${r}`).value = safeText(ag.branch);
      writeAttendanceCells(ws, r, ag.dailyAttendance, data.daysInMonth);
      ws.getCell(`AJ${r}`).value = fx(`SUM(E${r}:AI${r})`, ag.workedDays);
      ws.getCell(`AJ${r}`).numFmt = FMT_DAY;
      ws.getCell(`AL${r}`).value = "ТП";
      writeBaseGrid(ws, layout, r, ag.grid);

      const agg = ag.code ? salesIdx.get(ag.code.toLowerCase()) : undefined;
      const pcts = new Array<number>(K).fill(0);
      let sumP = 0;
      let sumO = 0;
      let sumR = 0;

      for (const kb of kpiBlocks) {
        const lbl = ag.kpiNames[kb.idx] ?? "";
        ws.getCell(`${kb.lbl}${r}`).value = lbl;
        const plan = round2(ag.kpiPlans[kb.idx] ?? 0);
        const key = lbl.toLowerCase();
        const ord = lbl ? round2(agg?.ordersByKpi.get(key) ?? 0) : 0;
        const ret = lbl ? round2(agg?.returnsByKpi.get(key) ?? 0) : 0;
        const fact = round2(ord - ret);
        const pct = plan > 0 ? fact / plan : 0;
        pcts[kb.idx] = pct;

        ws.getCell(`${kb.plan}${r}`).value =
          ranges.linkHelpers && ranges.hasPlan && ag.code
            ? fx(`IF($A${r}="",0,SUMIF(PLAN!$B$2:$B$${ranges.planLastRow},$A${r},PLAN!$${kb.planCol}$2:$${kb.planCol}$${ranges.planLastRow}))`, plan)
            : plan;
        ws.getCell(`${kb.ord}${r}`).value =
          ranges.linkHelpers && ranges.hasSales
            ? fx(
                `IF(OR($A${r}="",${kb.lbl}${r}=""),0,SUMIFS(SAVDO_PLAN!$I$2:$I$${ranges.salesLastRow},SAVDO_PLAN!$E$2:$E$${ranges.salesLastRow},$A${r},SAVDO_PLAN!$C$2:$C$${ranges.salesLastRow},"Заказ",SAVDO_PLAN!$J$2:$J$${ranges.salesLastRow},${kb.lbl}${r}))`,
                ord
              )
            : ord;
        ws.getCell(`${kb.ret}${r}`).value =
          ranges.linkHelpers && ranges.hasSales
            ? fx(
                `IF(OR($A${r}="",${kb.lbl}${r}=""),0,ABS(SUMIFS(SAVDO_PLAN!$I$2:$I$${ranges.salesLastRow},SAVDO_PLAN!$E$2:$E$${ranges.salesLastRow},$A${r},SAVDO_PLAN!$C$2:$C$${ranges.salesLastRow},"Возврат*",SAVDO_PLAN!$J$2:$J$${ranges.salesLastRow},${kb.lbl}${r})))`,
                ret
              )
            : ret;
        ws.getCell(`${kb.fact}${r}`).value = fx(`${kb.ord}${r}-${kb.ret}${r}`, fact);
        ws.getCell(`${kb.pct}${r}`).value = fx(`IFERROR(${kb.fact}${r}/${kb.plan}${r},0)`, pct);
        for (const col of [kb.plan, kb.ord, kb.ret, kb.fact]) ws.getCell(`${col}${r}`).numFmt = FMT_MONEY;
        ws.getCell(`${kb.pct}${r}`).numFmt = FMT_PCT;

        sumP += plan; sumO += ord; sumR += ret;
        tPlan[kb.idx]! += plan; tOrd[kb.idx]! += ord; tRet[kb.idx]! += ret;
      }

      writeTotalKpiRow(r, sumP, sumO, sumR);

      const akb = agg?.akb ?? 0;
      ws.getCell(`${clients.okb}${r}`).value = ag.okb;
      ws.getCell(`${clients.akb}${r}`).value =
        ranges.linkHelpers && ranges.hasSales
          ? fx(`IF($A${r}="",0,SUMIFS(SAVDO_PLAN!$K$2:$K$${ranges.salesLastRow},SAVDO_PLAN!$E$2:$E$${ranges.salesLastRow},$A${r}))`, akb)
          : akb;
      ws.getCell(`${clients.okb}${r}`).numFmt = FMT_INT;
      ws.getCell(`${clients.akb}${r}`).numFmt = FMT_INT;
      tOkb += ag.okb; tAkb += akb;

      tAgPayroll += writeEarnedPayroll(ws, layout, r, ag.grid, ag.workedDays, data.planWorkDays, pcts, ag.manual);

      const kirim = round2(ag.code ? (kirimByAgent.get(ag.code.toLowerCase()) ?? 0) : 0);
      ws.getCell(`${cash.kirim}${r}`).value =
        ranges.linkHelpers && ranges.hasPay
          ? fx(`IF($A${r}="",0,SUMIF(${KIRIM_SHEET}!$E$2:$E$${ranges.payLastRow},$A${r},${KIRIM_SHEET}!$F$2:$F$${ranges.payLastRow}))`, kirim)
          : kirim;
      ws.getCell(`${cash.kirim}${r}`).numFmt = FMT_MONEY;
      tKirim += kirim;

      if (ag.expeditor) {
        const e = ag.expeditor;
        const deliv = data.planWorkDays > 0 ? ((e.fix + e.road + e.plan) / data.planWorkDays) * e.workedDays : 0;
        tDelivery += deliv;
        ws.getCell(`${delivery.total}${r}`).value = fx(
          `IFERROR((${delivery.fix}${r}/$A$1*${delivery.days}${r})+(${delivery.road}${r}/$A$1*${delivery.days}${r})+(${delivery.plan}${r}/$A$1*${delivery.days}${r}),0)`,
          round2(deliv)
        );
        ws.getCell(`${delivery.days}${r}`).value = e.workedDays;
        ws.getCell(`${delivery.name}${r}`).value = safeText(e.name);
        ws.getCell(`${delivery.fix}${r}`).value = round2(e.fix);
        ws.getCell(`${delivery.road}${r}`).value = round2(e.road);
        ws.getCell(`${delivery.plan}${r}`).value = round2(e.plan);
        ws.getCell(`${delivery.total}${r}`).numFmt = FMT_MONEY;
        ws.getCell(`${delivery.days}${r}`).numFmt = FMT_DAY;
        for (const col of [delivery.fix, delivery.road, delivery.plan]) ws.getCell(`${col}${r}`).numFmt = FMT_MONEY;
      }
    }

    const lastAgRow = row - 1;
    const svrRow = row++;
    svrRows.push(svrRow);
    const svr: ResSupervisorRow = team.supervisor;
    styleDataRow(ws, layout, svrRow, true);
    ws.getCell(`A${svrRow}`).value = safeText(svr.code);
    ws.getCell(`B${svrRow}`).value = safeText(svr.fullName);
    ws.getCell(`C${svrRow}`).value = safeText(svr.branch);
    writeAttendanceCells(ws, svrRow, svr.dailyAttendance, data.daysInMonth);
    ws.getCell(`AJ${svrRow}`).value = fx(`SUM(E${svrRow}:AI${svrRow})`, svr.workedDays);
    ws.getCell(`AJ${svrRow}`).numFmt = FMT_DAY;
    ws.getCell(`AL${svrRow}`).value = "СВР";
    writeBaseGrid(ws, layout, svrRow, svr.grid);

    const hasAgents = lastAgRow >= firstAgRow;
    const svrPcts = new Array<number>(K).fill(0);
    let stP = 0; let stO = 0; let stR = 0;
    for (const kb of kpiBlocks) {
      ws.getCell(`${kb.lbl}${svrRow}`).value = team.kpiLabels[kb.idx] ?? "";
      const p = round2(tPlan[kb.idx] ?? 0);
      const o = round2(tOrd[kb.idx] ?? 0);
      const rt = round2(tRet[kb.idx] ?? 0);
      const f = round2(o - rt);
      const pct = p > 0 ? f / p : 0;
      svrPcts[kb.idx] = pct;
      stP += p; stO += o; stR += rt;
      grand.plan[kb.idx]! += p; grand.ord[kb.idx]! += o; grand.ret[kb.idx]! += rt;

      ws.getCell(`${kb.plan}${svrRow}`).value = hasAgents ? fx(`SUM(${kb.plan}${firstAgRow}:${kb.plan}${lastAgRow})`, p) : 0;
      ws.getCell(`${kb.ord}${svrRow}`).value = hasAgents ? fx(`SUM(${kb.ord}${firstAgRow}:${kb.ord}${lastAgRow})`, o) : 0;
      ws.getCell(`${kb.ret}${svrRow}`).value = hasAgents ? fx(`SUM(${kb.ret}${firstAgRow}:${kb.ret}${lastAgRow})`, rt) : 0;
      ws.getCell(`${kb.fact}${svrRow}`).value = fx(`${kb.ord}${svrRow}-${kb.ret}${svrRow}`, f);
      ws.getCell(`${kb.pct}${svrRow}`).value = fx(`IFERROR(${kb.fact}${svrRow}/${kb.plan}${svrRow},0)`, pct);
      for (const col of [kb.plan, kb.ord, kb.ret, kb.fact]) ws.getCell(`${col}${svrRow}`).numFmt = FMT_MONEY;
      ws.getCell(`${kb.pct}${svrRow}`).numFmt = FMT_PCT;
    }
    writeTotalKpiRow(svrRow, stP, stO, stR);

    ws.getCell(`${clients.okb}${svrRow}`).value = hasAgents ? fx(`SUM(${clients.okb}${firstAgRow}:${clients.okb}${lastAgRow})`, tOkb) : 0;
    ws.getCell(`${clients.akb}${svrRow}`).value = hasAgents ? fx(`SUM(${clients.akb}${firstAgRow}:${clients.akb}${lastAgRow})`, tAkb) : 0;
    ws.getCell(`${clients.okb}${svrRow}`).numFmt = FMT_INT;
    ws.getCell(`${clients.akb}${svrRow}`).numFmt = FMT_INT;

    const svrSalary = writeEarnedPayroll(ws, layout, svrRow, svr.grid, svr.workedDays, data.planWorkDays, svrPcts, svr.manual);
    ws.getCell(`${cash.kirim}${svrRow}`).value = hasAgents ? fx(`SUM(${cash.kirim}${firstAgRow}:${cash.kirim}${lastAgRow})`, round2(tKirim)) : 0;
    ws.getCell(`${delivery.total}${svrRow}`).value = hasAgents ? fx(`SUM(${delivery.total}${firstAgRow}:${delivery.total}${lastAgRow})`, round2(tDelivery)) : 0;
    ws.getCell(`${cash.kirim}${svrRow}`).numFmt = FMT_MONEY;
    ws.getCell(`${delivery.total}${svrRow}`).numFmt = FMT_MONEY;

    const teamRasxod = round2(tAgPayroll + svrSalary + tDelivery);
    if (hasAgents) {
      if (lastAgRow > firstAgRow) ws.mergeCells(`${cash.rasxod}${firstAgRow}:${cash.rasxod}${lastAgRow}`);
      const cqTop = ws.getCell(`${cash.rasxod}${firstAgRow}`);
      cqTop.value = fx(`SUM(${payroll.oylik}${firstAgRow}:${payroll.oylik}${svrRow},${delivery.total}${svrRow})`, teamRasxod);
      cqTop.numFmt = FMT_MONEY;
      cqTop.alignment = alignSpec("center", true, "middle");
      ws.getCell(`${cash.rasxod}${svrRow}`).value = fx(`IFERROR(${cash.rasxod}${firstAgRow}/${cash.kirim}${svrRow},0)`, tKirim > 0 ? teamRasxod / tKirim : 0);
    } else {
      ws.getCell(`${cash.rasxod}${svrRow}`).value = fx(`IFERROR(SUM(${payroll.oylik}${svrRow},${delivery.total}${svrRow})/${cash.kirim}${svrRow},0)`, tKirim > 0 ? teamRasxod / tKirim : 0);
    }
    ws.getCell(`${cash.rasxod}${svrRow}`).numFmt = FMT_PCT;

    grand.okb += tOkb; grand.akb += tAkb;
    grand.payroll += tAgPayroll + svrSalary; grand.kirim += tKirim; grand.delivery += tDelivery;
  }

  const lastDataRow = row - 1;
  writeTopTotalsRow(ws, layout, svrRows, lastDataRow, grand, {
    planWorkDays: data.planWorkDays,
    elapsedWorkDays: data.elapsedWorkDays,
    year: data.year,
    month: data.month,
    salesLastRow: ranges.salesLastRow,
    hasSales: ranges.linkHelpers && ranges.hasSales,
    monSatMatches: data.planWorkDays === countMonSatDays(data.year, data.month)
  });
  addMainConditionalFormatting(ws, lastDataRow);
  registerMainBlockNames(wb, data.mainSheetName, layout, lastDataRow);
}
