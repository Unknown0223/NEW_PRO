import type ExcelJS from "exceljs";
import { computeResKpiBonus } from "./res-report.data.helpers";
import type { MainSheetLayout } from "./res-report.sheet-main.blocks";
import {
  FMT_DAY,
  FMT_MONEY,
  RES_COLORS,
  THIN_BORDER,
  alignSpec,
  colIndex,
  fontSpec,
  fx,
  round2,
  setStyle,
  solidFill
} from "./res-report.styles";
import type { ResAgentRow } from "./res-report.types";

const START_E = colIndex("E");

export function writeAttendanceCells(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  daily: Array<number | null>,
  daysInMonth: number
): void {
  for (let d = 0; d < 31; d++) {
    if (d >= daysInMonth) continue;
    const v = daily[d];
    if (v !== null && v !== undefined) {
      const cell = ws.getCell(rowNum, START_E + d);
      cell.value = v;
      cell.numFmt = FMT_DAY;
    }
  }
}

export function writeBaseGrid(ws: ExcelJS.Worksheet, layout: MainSheetLayout, r: number, grid: ResAgentRow["grid"]): void {
  const g = layout.grid;
  ws.getCell(`${g.fix}${r}`).value = round2(grid.fix);
  ws.getCell(`${g.road}${r}`).value = round2(grid.road);
  ws.getCell(`${g.nollash}${r}`).value = round2(grid.nollash);
  let kpiSum = 0;
  for (let i = 0; i < layout.kpiCount; i++) {
    const v = round2(grid.kpi[i] ?? 0);
    ws.getCell(`${g.kpi[i]!}${r}`).value = v;
    kpiSum += v;
  }
  ws.getCell(`${g.total}${r}`).value = round2(grid.totalKpi);
  const itog = round2(grid.fix + grid.road + grid.nollash + kpiSum + grid.totalKpi);
  ws.getCell(`${g.itog}${r}`).value = fx(`SUM(${g.fix}${r}:${g.total}${r})`, itog);
  for (const col of [g.fix, g.road, g.nollash, ...g.kpi, g.total, g.itog]) {
    ws.getCell(`${col}${r}`).numFmt = FMT_MONEY;
  }
}

export function writeEarnedPayroll(
  ws: ExcelJS.Worksheet,
  layout: MainSheetLayout,
  r: number,
  grid: ResAgentRow["grid"],
  worked: number,
  planWorkDays: number,
  pcts: number[],
  manual: ResAgentRow["manual"]
): number {
  const g = layout.grid;
  const p = layout.payroll;
  const denom = planWorkDays > 0 ? planWorkDays : 0;
  const fxSum = denom ? (grid.fix / denom) * worked : 0;
  const roadSum = denom ? (grid.road / denom) * worked : 0;
  ws.getCell(`${p.fix}${r}`).value = fx(`IFERROR(${g.fix}${r}/$A$1*AJ${r},0)`, round2(fxSum));
  ws.getCell(`${p.road}${r}`).value = fx(`IFERROR(${g.road}${r}/$A$1*AJ${r},0)`, round2(roadSum));
  if (manual.nollash !== null) ws.getCell(`${p.nollash}${r}`).value = round2(manual.nollash);

  let kpiSum = 0;
  for (const kb of layout.kpiBlocks) {
    const bonus = computeResKpiBonus(pcts[kb.idx] ?? 0, grid.kpi[kb.idx] ?? 0);
    kpiSum += bonus;
    ws.getCell(`${kb.bonusCol}${r}`).value = fx(
      `IFERROR(IF(${kb.pct}${r}<0.609,0,MIN(${kb.pct}${r},1.2)*${kb.gridCol}${r}),0)`,
      round2(bonus)
    );
  }
  if (manual.obshiy !== null) ws.getCell(`${p.obshiy}${r}`).value = round2(manual.obshiy);
  if (manual.dopBonus !== null) ws.getCell(`${p.dop}${r}`).value = round2(manual.dopBonus);
  if (manual.uchrBonus !== null) ws.getCell(`${p.uchr}${r}`).value = round2(manual.uchrBonus);

  const total =
    fxSum + roadSum + (manual.nollash ?? 0) + kpiSum + (manual.obshiy ?? 0) + (manual.dopBonus ?? 0) + (manual.uchrBonus ?? 0);
  ws.getCell(`${p.oylik}${r}`).value = fx(`IFERROR(SUM(${p.fix}${r}:${p.uchr}${r}),0)`, round2(total));
  for (const col of [p.fix, p.road, p.nollash, ...p.kpi, p.obshiy, p.dop, p.uchr, p.oylik]) {
    ws.getCell(`${col}${r}`).numFmt = FMT_MONEY;
  }
  return total;
}

export function styleDataRow(ws: ExcelJS.Worksheet, layout: MainSheetLayout, r: number, isSvr: boolean): void {
  ws.getRow(r).height = isSvr ? 22 : 18.5;
  const fill = isSvr ? RES_COLORS.svrFill : RES_COLORS.agentFill;
  const textColor = isSvr ? RES_COLORS.white : RES_COLORS.black;
  const delNameCol = layout.delivery.name;
  for (let c = 1; c <= layout.lastCol; c++) {
    const cell = ws.getCell(r, c);
    const col = cell.address.replace(/\d+$/, "");
    if (layout.spacerCols.has(col)) {
      setStyle(cell, {
        font: fontSpec({ size: 8, color: layout.kpiLabelCols.has(col) ? RES_COLORS.white : textColor }),
        align: alignSpec("center", false),
        border: null
      });
      continue;
    }
    setStyle(cell, {
      fill,
      font: fontSpec({ size: 10, bold: isSvr || layout.boldCols.has(col), color: textColor }),
      align: alignSpec(col === "B" || col === delNameCol ? "left" : "center", true),
      border: THIN_BORDER
    });
  }
}

export function addMainConditionalFormatting(ws: ExcelJS.Worksheet, lastDataRow: number): void {
  if (lastDataRow < 5) return;
  const alertStyle = {
    fill: solidFill(RES_COLORS.alertBg),
    font: { bold: true, color: { argb: RES_COLORS.alertFg } }
  };
  // ExcelJS `containsText` ni `operator`/`text` siz yozadi; Excel sheet1 ni tashlab yuboradi.
  ws.addConditionalFormatting({
    ref: `B5:B${lastDataRow}`,
    rules: [
      { type: "expression", formulae: ['NOT(ISERROR(SEARCH("Vakant",B5)))'], priority: 1, style: alertStyle },
      {
        type: "expression",
        formulae: ['NOT(ISERROR(SEARCH("ишдан бушади",B5)))'],
        priority: 2,
        style: alertStyle
      }
    ]
  });
  ws.addConditionalFormatting({
    ref: `E5:AI${lastDataRow}`,
    rules: [
      {
        type: "cellIs",
        operator: "equal",
        formulae: ["0"],
        priority: 3,
        style: { fill: solidFill(RES_COLORS.alertBg), font: { color: { argb: RES_COLORS.alertFg } } }
      }
    ]
  });
}
