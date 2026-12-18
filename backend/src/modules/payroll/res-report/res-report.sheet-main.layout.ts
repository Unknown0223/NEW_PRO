import type ExcelJS from "exceljs";
import type { MainSheetLayout } from "./res-report.sheet-main.blocks";
import {
  FMT_INT,
  FMT_MONEY,
  FMT_PCT,
  HEADER_BORDER,
  RES_COLORS,
  alignSpec,
  colIndex,
  fontSpec,
  fx,
  round2,
  setStyle
} from "./res-report.styles";

export function configureMainColumns(ws: ExcelJS.Worksheet, layout: MainSheetLayout): void {
  for (const def of layout.cols) {
    const col = ws.getColumn(def.col);
    col.width = def.width;
    if (def.hidden) col.hidden = true;
    if (def.outline) col.outlineLevel = def.outline;
  }
  ws.getColumn(layout.trailingCol).width = 3;
}

export function writeMainHeaders(
  ws: ExcelJS.Worksheet,
  layout: MainSheetLayout,
  firstKpiLabels: string[],
  daysInMonth: number
): void {
  ws.getRow(1).height = 26;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 28;

  const { payroll, grid, total, clients, cash, delivery, kpiBlocks } = layout;
  for (let c = 1; c <= layout.lastCol; c++) {
    setStyle(ws.getCell(1, c), {
      fill: RES_COLORS.navy,
      font: fontSpec({ size: 10, bold: true, color: RES_COLORS.gold }),
      align: alignSpec("center", true),
      border: HEADER_BORDER
    });
    setStyle(ws.getCell(2, c), {
      fill: RES_COLORS.groupBlue,
      font: fontSpec({ size: 9.5, bold: true, color: RES_COLORS.white }),
      align: alignSpec("center", true),
      border: HEADER_BORDER
    });
    const isPayrollCol = c >= payroll.fromIdx && c <= payroll.toIdx;
    setStyle(ws.getCell(3, c), {
      fill: isPayrollCol ? RES_COLORS.purple : RES_COLORS.navy,
      font: fontSpec({ size: 9, bold: true, color: RES_COLORS.white }),
      align: alignSpec("center", true),
      border: HEADER_BORDER
    });
  }

  // Row 2 group labels
  ws.getCell("A2").value = "XODIM";
  ws.getCell("AJ2").value = "TABEL";
  ws.getCell(`${grid.itog}2`).value = "OKLAD";
  for (const kb of kpiBlocks) {
    ws.getCell(`${kb.plan}2`).value = firstKpiLabels[kb.idx] || `KPI_${kb.idx + 1}`;
  }
  ws.getCell(`${total.plan}2`).value = fx(`${grid.total}3`, "TOTAL%");
  ws.mergeCells(`${payroll.fix}2:${payroll.oylik}2`);
  ws.getCell(`${payroll.fix}2`).value = "JAMI OYLIGI";
  ws.getCell(`${payroll.fix}2`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: RES_COLORS.purple } };
  ws.getCell(`${cash.kirim}2`).value = "UMUMIY KIRIMI";
  ws.getCell(`${delivery.total}2`).value = "DOSTAVKA";

  // Row 3 column titles
  const titles: Array<[string, string]> = [
    ["A", "SMART CODE NEW"],
    ["B", "F.I.SH"],
    ["C", "HUDUDI"],
    ["AJ", "Ish kuni"],
    ["AL", "№"],
    [grid.fix, "FIXSA"],
    [grid.road, "DOROJNIY"],
    [grid.nollash, "НОЛЛАШ"],
    [grid.total, "TOTAL%"],
    [grid.itog, "ITOG"],
    [total.plan, "PLAN"],
    [total.ord, "Заказ"],
    [total.ret, "Возврат с полки"],
    [total.fact, "FACT"],
    [total.pct, "FACT %"],
    [clients.okb, "OKB"],
    [clients.akb, "AKB"],
    [payroll.fix, "FX SUM"],
    [payroll.road, "DOROJNIY"],
    [payroll.nollash, "НОЛЛАШ"],
    [payroll.obshiy, "Общий"],
    [payroll.dop, "Dop bonus"],
    [payroll.uchr, "Uchr bonus"],
    [payroll.oylik, "OYLIK"],
    [cash.kirim, "KIRIM"],
    [cash.rasxod, "RASXOD"],
    [delivery.total, "BELGILANGAN JAMI OYLIK"],
    [delivery.days, "ISH KUNI"],
    [delivery.name, "F.I.SH"],
    [delivery.fix, "FX SUM"],
    [delivery.road, "DOROJNIY"],
    [delivery.plan, "PLAN"]
  ];
  for (const [col, text] of titles) {
    ws.getCell(`${col}3`).value = text;
  }
  for (const kb of kpiBlocks) {
    ws.getCell(`${kb.gridCol}3`).value = `KPI_${kb.idx + 1}`;
    ws.getCell(`${kb.bonusCol}3`).value = firstKpiLabels[kb.idx] || `KPI_${kb.idx + 1}`;
    ws.getCell(`${kb.plan}3`).value = "PLAN";
    ws.getCell(`${kb.ord}3`).value = "Заказ";
    ws.getCell(`${kb.ret}3`).value = "Возврат с полки";
    ws.getCell(`${kb.fact}3`).value = "FACT";
    ws.getCell(`${kb.pct}3`).value = "FACT %";
  }
  for (let d = 1; d <= 31; d++) {
    ws.getCell(3, colIndex("E") + d - 1).value = d <= daysInMonth ? d : "";
  }
}

export function writeSeparatorRow(
  ws: ExcelJS.Worksheet,
  layout: MainSheetLayout,
  rowNum: number,
  kpiLabels: string[],
  nextAgentRow: number,
  includePayrollLabels: boolean
): void {
  ws.getRow(rowNum).height = 22;
  for (let c = 1; c <= layout.lastCol; c++) {
    setStyle(ws.getCell(rowNum, c), {
      fill: RES_COLORS.sepFill,
      font: fontSpec({ size: 8.5, bold: true, color: RES_COLORS.navy }),
      align: alignSpec("center", true),
      border: HEADER_BORDER
    });
  }
  for (const kb of layout.kpiBlocks) {
    const label = kpiLabels[kb.idx] || "";
    ws.getCell(`${kb.plan}${rowNum}`).value = fx(`IF(${kb.lbl}${nextAgentRow}="","",${kb.lbl}${nextAgentRow})`, label);
    ws.getCell(`${kb.gridCol}${rowNum}`).value = fx(`${kb.plan}${rowNum}`, label);
    if (includePayrollLabels) {
      ws.getCell(`${kb.bonusCol}${rowNum}`).value = label || `KPI_${kb.idx + 1}`;
    }
  }
  ws.getCell(`${layout.total.plan}${rowNum}`).value = "Общий";
  if (includePayrollLabels) {
    ws.getCell(`${layout.payroll.fix}${rowNum}`).value = "FX SUM";
    ws.getCell(`${layout.payroll.road}${rowNum}`).value = "DOROJNIY";
    ws.getCell(`${layout.payroll.nollash}${rowNum}`).value = "НОЛЛАШ";
  }
}

export type GrandTotals = {
  plan: number[];
  ord: number[];
  ret: number[];
  okb: number;
  akb: number;
  payroll: number;
  kirim: number;
  delivery: number;
};

export function sumExpr(col: string, rows: number[]): string {
  if (rows.length === 0) return "0";
  return rows.map((r) => `${col}${r}`).join("+");
}

export function sumCells(refs: string[]): string {
  if (refs.length === 0) return "0";
  return refs.join("+");
}

export function writeTopTotalsRow(
  ws: ExcelJS.Worksheet,
  layout: MainSheetLayout,
  svrRows: number[],
  lastDataRow: number,
  totals: GrandTotals,
  meta: {
    planWorkDays: number;
    elapsedWorkDays: number;
    year: number;
    month: number;
    salesLastRow: number;
    hasSales: boolean;
    monSatMatches: boolean;
  }
): void {
  const { planWorkDays, elapsedWorkDays, year, month, salesLastRow, hasSales, monSatMatches } = meta;
  const { total, clients, payroll: pay, cash, delivery: del } = layout;

  const a1 = ws.getCell("A1");
  a1.value = monSatMatches
    ? fx(`SUMPRODUCT(--(WEEKDAY(DATE(${year},${month},ROW(INDIRECT("1:"&DAY(EOMONTH(DATE(${year},${month},1),0))))),2)<>7))`, planWorkDays)
    : planWorkDays;
  a1.numFmt = FMT_INT;

  const b1 = ws.getCell("B1");
  b1.value = hasSales
    ? fx(
        `IF(COUNT(SAVDO_PLAN!B2:B${salesLastRow})=0,0,MAX(SAVDO_PLAN!B2:B${salesLastRow})-DATE(${year},${month},1)+1-INT((MAX(SAVDO_PLAN!B2:B${salesLastRow})-DATE(${year},${month},1)+WEEKDAY(DATE(${year},${month},1),2))/7))`,
        elapsedWorkDays
      )
    : elapsedWorkDays;
  b1.numFmt = FMT_INT;
  ws.getCell("C1").value = "RESPUBLIKA";

  let tPlan = 0;
  let tOrd = 0;
  let tRet = 0;
  for (const kb of layout.kpiBlocks) {
    const p = round2(totals.plan[kb.idx] ?? 0);
    const o = round2(totals.ord[kb.idx] ?? 0);
    const r = round2(totals.ret[kb.idx] ?? 0);
    const f = round2(o - r);
    const pct = p > 0 ? f / p : 0;
    tPlan += p;
    tOrd += o;
    tRet += r;
    ws.getCell(`${kb.plan}1`).value = fx(sumExpr(kb.plan, svrRows), p);
    ws.getCell(`${kb.ord}1`).value = fx(sumExpr(kb.ord, svrRows), o);
    ws.getCell(`${kb.ret}1`).value = fx(sumExpr(kb.ret, svrRows), r);
    ws.getCell(`${kb.fact}1`).value = fx(sumExpr(kb.fact, svrRows), f);
    ws.getCell(`${kb.pct}1`).value = fx(`IFERROR(${kb.fact}1/${kb.plan}1,0)`, pct);
    for (const col of [kb.plan, kb.ord, kb.ret, kb.fact]) ws.getCell(`${col}1`).numFmt = FMT_MONEY;
    ws.getCell(`${kb.pct}1`).numFmt = FMT_PCT;
  }

  const tFact = round2(tOrd - tRet);
  ws.getCell(`${total.plan}1`).value = fx(sumExpr(total.plan, svrRows), round2(tPlan));
  ws.getCell(`${total.ord}1`).value = fx(sumExpr(total.ord, svrRows), round2(tOrd));
  ws.getCell(`${total.ret}1`).value = fx(sumExpr(total.ret, svrRows), round2(tRet));
  ws.getCell(`${total.fact}1`).value = fx(sumExpr(total.fact, svrRows), tFact);
  ws.getCell(`${total.pct}1`).value = fx(`IFERROR(${total.fact}1/${total.plan}1,0)`, tPlan > 0 ? tFact / tPlan : 0);
  for (const col of [total.plan, total.ord, total.ret, total.fact]) ws.getCell(`${col}1`).numFmt = FMT_MONEY;
  ws.getCell(`${total.pct}1`).numFmt = FMT_PCT;

  ws.getCell(`${clients.okb}1`).value = fx(sumExpr(clients.okb, svrRows), totals.okb);
  ws.getCell(`${clients.akb}1`).value = fx(sumExpr(clients.akb, svrRows), totals.akb);
  ws.getCell(`${clients.okb}1`).numFmt = FMT_INT;
  ws.getCell(`${clients.akb}1`).numFmt = FMT_INT;

  const payroll = round2(totals.payroll);
  const delivery = round2(totals.delivery);
  const kirim = round2(totals.kirim);
  const rasxod = round2(payroll + delivery);
  ws.getCell(`${pay.oylik}1`).value = lastDataRow >= 5 ? fx(`SUM(${pay.oylik}5:${pay.oylik}${lastDataRow})`, payroll) : 0;
  ws.getCell(`${cash.kirim}1`).value = fx(sumExpr(cash.kirim, svrRows), kirim);
  ws.getCell(`${cash.rasxod}1`).value = fx(`${pay.oylik}1+${del.total}1`, rasxod);
  ws.getCell(`${del.total}1`).value = fx(sumExpr(del.total, svrRows), delivery);
  for (const col of [pay.oylik, cash.kirim, cash.rasxod, del.total]) ws.getCell(`${col}1`).numFmt = FMT_MONEY;

  const cq2 = ws.getCell(`${cash.rasxod}2`);
  cq2.value = fx(`IFERROR(${cash.rasxod}1/${cash.kirim}1,0)`, kirim > 0 ? rasxod / kirim : 0);
  cq2.numFmt = FMT_PCT;
  cq2.font = fontSpec({ size: 10, bold: true, color: RES_COLORS.gold });
}
