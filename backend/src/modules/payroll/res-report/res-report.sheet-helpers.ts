import type ExcelJS from "exceljs";
import {
  FMT_DATE,
  FMT_INT,
  FMT_MONEY,
  HEADER_BORDER,
  RES_COLORS,
  THIN_BORDER,
  alignSpec,
  colLetter,
  fontSpec,
  fx,
  quoteSheet,
  round2,
  safeText,
  setStyle,
  ymdToExcelDate
} from "./res-report.styles";
import type { ResReportData } from "./res-report.types";

const KIRIM_SHEET = quoteSheet("KIRIM SUMMALARI ");

export type HelperSheetRanges = {
  salesLastRow: number;
  hasSales: boolean;
  debtLastRow: number;
  hasDebt: boolean;
  payLastRow: number;
  hasPay: boolean;
  cashLastRow: number;
  hasCash: boolean;
};

/** `SAVDO` varag'i: kunlik sotuv/kirim yig'indisi + kategoriya × narx turi matritsasi. */
export function buildSavdoSheet(wb: ExcelJS.Workbook, data: ResReportData, ranges: HelperSheetRanges): void {
  const ws = wb.addWorksheet("SAVDO", {
    views: [{ state: "frozen", xSplit: 2, ySplit: 0, showGridLines: true }],
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const branches = data.branches;
  const categories = data.categories;
  const priceTypes = data.priceTypes;
  const reportDate = ymdToExcelDate(data.reportDateYmd);

  ws.getColumn(1).width = 12;
  ws.getColumn(2).width = 18;
  ws.getColumn(3).width = 4;

  // Row 1 filter cells (`A1='Заказ'`, `B1:D1` report date — haqiqiy Excel Date)
  ws.getRow(1).height = 22;
  ws.getCell("A1").value = "Заказ";
  setStyle(ws.getCell("A1"), { fill: RES_COLORS.navy, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  ws.mergeCells("B1:D1");
  ws.getCell("B1").value = reportDate;
  setStyle(ws.getCell("B1"), { fill: RES_COLORS.sepFill, font: fontSpec({ bold: true, color: RES_COLORS.navy }), align: alignSpec("center"), numFmt: FMT_DATE, border: HEADER_BORDER });

  // Precompute daily caches for exact cached formula values
  const daySalesByKey = new Map<string, number>();
  for (const r of data.salesRows) {
    if (r.dateYmd !== data.reportDateYmd || r.orderType !== "Заказ") continue;
    const k = `${r.branch.toLowerCase()}\u0000${r.category.toLowerCase()}\u0000${r.priceType.toLowerCase()}`;
    daySalesByKey.set(k, (daySalesByKey.get(k) ?? 0) + r.amount);
  }
  const dayKirimByBranch = new Map<string, number>();
  for (const p of data.programPayments) {
    if (p.dateYmd !== data.reportDateYmd) continue;
    const k = p.branch.toLowerCase();
    dayKirimByBranch.set(k, (dayKirimByBranch.get(k) ?? 0) + p.amount);
  }

  // Matrix header coordinates (starts at row 16, or pushed down if >10 branches)
  const topHeaderRow = 4;
  const topFirstRow = 5;
  const topLastRow = topFirstRow + Math.max(branches.length, 1) - 1;
  const topTotalRow = topLastRow + 1;
  const matCatRow = Math.max(16, topTotalRow + 2);
  const matPtRow = matCatRow + 1;
  const matFirstRow = matPtRow + 1;
  const matLastRow = matFirstRow + Math.max(branches.length, 1) - 1;
  const matTotalRow = matLastRow + 1;
  const kassaLastRow = 4 + Math.max(branches.length, 1) - 1;

  const matColCount = Math.max(categories.length * priceTypes.length, 1);
  const matStartCol = 3; // C
  const matEndCol = matStartCol + matColCount - 1;
  const matEndLetter = colLetter(matEndCol);

  // Top summary table (`D4:L...`, asl andoza)
  ws.getRow(topHeaderRow).height = 22;
  ws.mergeCells(`D${topHeaderRow}:E${topHeaderRow}`);
  ws.mergeCells(`F${topHeaderRow}:H${topHeaderRow}`);
  ws.mergeCells(`J${topHeaderRow}:L${topHeaderRow}`);
  ws.getCell(`D${topHeaderRow}`).value = "Filial";
  ws.getCell(`F${topHeaderRow}`).value = "Сотув";
  ws.getCell(`J${topHeaderRow}`).value = "Кирим";
  for (const ref of [`D${topHeaderRow}`, `E${topHeaderRow}`, `F${topHeaderRow}`, `G${topHeaderRow}`, `H${topHeaderRow}`, `J${topHeaderRow}`, `K${topHeaderRow}`, `L${topHeaderRow}`]) {
    setStyle(ws.getCell(ref), { fill: RES_COLORS.navy, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  }

  let grandSales = 0;
  let grandKirim = 0;
  branches.forEach((br, i) => {
    const r = topFirstRow + i;
    ws.getRow(r).height = 19;
    ws.mergeCells(`D${r}:E${r}`);
    ws.mergeCells(`F${r}:H${r}`);
    ws.mergeCells(`J${r}:L${r}`);
    let brSales = 0;
    for (const cat of categories) {
      for (const pt of priceTypes) {
        brSales += daySalesByKey.get(`${br.toLowerCase()}\u0000${cat.toLowerCase()}\u0000${pt.toLowerCase()}`) ?? 0;
      }
    }
    const brKirim = dayKirimByBranch.get(br.toLowerCase()) ?? 0;
    grandSales += brSales;
    grandKirim += brKirim;

    ws.getCell(`D${r}`).value = safeText(br);
    ws.getCell(`F${r}`).value = fx(`SUMPRODUCT($C$${matFirstRow}:$${matEndLetter}$${matLastRow}*($B$${matFirstRow}:$B$${matLastRow}=$D${r}))`, round2(brSales));
    ws.getCell(`J${r}`).value = fx(`IFERROR(INDEX(KASSA!$E$4:$E$${kassaLastRow},MATCH($D${r},KASSA!$B$4:$B$${kassaLastRow},0)),0)`, round2(brKirim));
    const fill = i % 2 === 0 ? RES_COLORS.agentFill : RES_COLORS.white;
    setStyle(ws.getCell(`D${r}`), { fill, font: fontSpec({ bold: true }), align: alignSpec("left"), border: THIN_BORDER });
    setStyle(ws.getCell(`F${r}`), { fill, font: fontSpec(), align: alignSpec("right"), numFmt: FMT_MONEY, border: THIN_BORDER });
    setStyle(ws.getCell(`J${r}`), { fill, font: fontSpec(), align: alignSpec("right"), numFmt: FMT_MONEY, border: THIN_BORDER });
  });

  ws.getRow(topTotalRow).height = 21;
  ws.mergeCells(`D${topTotalRow}:E${topTotalRow}`);
  ws.mergeCells(`F${topTotalRow}:H${topTotalRow}`);
  ws.mergeCells(`J${topTotalRow}:L${topTotalRow}`);
  ws.getCell(`D${topTotalRow}`).value = "TOTAL";
  ws.getCell(`F${topTotalRow}`).value = branches.length ? fx(`SUM(F${topFirstRow}:F${topLastRow})`, round2(grandSales)) : 0;
  ws.getCell(`J${topTotalRow}`).value = branches.length ? fx(`SUM(J${topFirstRow}:J${topLastRow})`, round2(grandKirim)) : 0;
  for (const [col, align, nf] of [["D", "center", undefined], ["F", "right", FMT_MONEY], ["J", "right", FMT_MONEY]] as const) {
    setStyle(ws.getCell(`${col}${topTotalRow}`), { fill: RES_COLORS.totalFill, font: fontSpec({ bold: true }), align: alignSpec(align), numFmt: nf, border: HEADER_BORDER });
  }

  // Matrix headers (categories × price types)
  ws.getRow(matCatRow).height = 22;
  ws.getRow(matPtRow).height = 20;
  ws.getCell(`B${matCatRow}`).value = "Филиал";
  ws.getCell(`B${matPtRow}`).value = "";
  setStyle(ws.getCell(`B${matCatRow}`), { fill: RES_COLORS.navy, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  setStyle(ws.getCell(`B${matPtRow}`), { fill: RES_COLORS.groupBlue, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });

  const colSpecs: Array<{ col: number; letter: string; cat: string; pt: string }> = [];
  let ci = matStartCol;
  for (const cat of categories) {
    for (const pt of priceTypes) {
      const letter = colLetter(ci);
      ws.getColumn(ci).width = Math.max(ws.getColumn(ci).width ?? 0, 14);
      ws.getCell(matCatRow, ci).value = safeText(cat);
      ws.getCell(matPtRow, ci).value = safeText(pt);
      setStyle(ws.getCell(matCatRow, ci), { fill: RES_COLORS.navy, font: fontSpec({ size: 9, bold: true, color: RES_COLORS.white }), align: alignSpec("center", true), border: HEADER_BORDER });
      setStyle(ws.getCell(matPtRow, ci), { fill: RES_COLORS.groupBlue, font: fontSpec({ size: 8.5, bold: true, color: RES_COLORS.white }), align: alignSpec("center", true), border: HEADER_BORDER });
      colSpecs.push({ col: ci, letter, cat, pt });
      ci++;
    }
  }

  const colTotals = new Array<number>(colSpecs.length).fill(0);
  branches.forEach((br, bi) => {
    const r = matFirstRow + bi;
    ws.getRow(r).height = 18.5;
    ws.getCell(`B${r}`).value = safeText(br);
    const fill = bi % 2 === 0 ? RES_COLORS.agentFill : RES_COLORS.white;
    setStyle(ws.getCell(`B${r}`), { fill, font: fontSpec({ bold: true }), align: alignSpec("left"), border: THIN_BORDER });

    colSpecs.forEach((sp, si) => {
      const val = daySalesByKey.get(`${br.toLowerCase()}\u0000${sp.cat.toLowerCase()}\u0000${sp.pt.toLowerCase()}`) ?? 0;
      colTotals[si]! += val;
      const cell = ws.getCell(r, sp.col);
      cell.value = ranges.hasSales
        ? fx(
            `SUMIFS(SAVDO_PLAN!$I$2:$I$${ranges.salesLastRow},SAVDO_PLAN!$A$2:$A$${ranges.salesLastRow},$B${r},SAVDO_PLAN!$B$2:$B$${ranges.salesLastRow},$B$1,SAVDO_PLAN!$F$2:$F$${ranges.salesLastRow},${sp.letter}$${matCatRow},SAVDO_PLAN!$H$2:$H$${ranges.salesLastRow},${sp.letter}$${matPtRow},SAVDO_PLAN!$C$2:$C$${ranges.salesLastRow},$A$1)`,
            round2(val)
          )
        : 0;
      setStyle(cell, { fill, font: fontSpec(), align: alignSpec("right"), numFmt: FMT_MONEY, border: THIN_BORDER });
    });
  });

  ws.getRow(matTotalRow).height = 21;
  ws.getCell(`B${matTotalRow}`).value = "ИТОГО";
  setStyle(ws.getCell(`B${matTotalRow}`), { fill: RES_COLORS.totalFill, font: fontSpec({ bold: true }), align: alignSpec("center"), border: HEADER_BORDER });
  colSpecs.forEach((sp, si) => {
    const cell = ws.getCell(matTotalRow, sp.col);
    cell.value = branches.length ? fx(`SUM(${sp.letter}${matFirstRow}:${sp.letter}${matLastRow})`, round2(colTotals[si]!)) : 0;
    setStyle(cell, { fill: RES_COLORS.totalFill, font: fontSpec({ bold: true }), align: alignSpec("right"), numFmt: FMT_MONEY, border: HEADER_BORDER });
  });
}

/** `KASSA` varag'i: kassa vs programma kunlik solishtirma va filial debitor qarzi. */
export function buildKassaSheet(wb: ExcelJS.Workbook, data: ResReportData, ranges: HelperSheetRanges): void {
  const ws = wb.addWorksheet("KASSA", {
    views: [{ state: "frozen", ySplit: 3, showGridLines: true }],
    properties: { tabColor: { argb: RES_COLORS.tabKassa } },
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const widths = [6, 20, 18, 18, 18, 18, 20];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  ws.getRow(1).height = 20;
  ws.getCell("A1").value = "Накд";
  setStyle(ws.getCell("A1"), { font: fontSpec({ bold: true }), border: null });

  ws.getRow(2).height = 22;
  ws.mergeCells("A2:G2");
  ws.getCell("A2").value = ymdToExcelDate(data.reportDateYmd);
  setStyle(ws.getCell("A2"), { fill: RES_COLORS.sepFill, font: fontSpec({ bold: true, color: RES_COLORS.navy }), align: alignSpec("center"), numFmt: FMT_DATE, border: HEADER_BORDER });

  ws.getRow(3).height = 24;
  const headers = ["№", "Филиал", "Кирим Касса ", data.cashPaymentLabel, "Программа", "Фарк", "Дебиторка"];
  headers.forEach((h, i) => {
    const cell = ws.getCell(3, i + 1);
    cell.value = h;
    setStyle(cell, { fill: RES_COLORS.navy, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  });

  const cashByBr = new Map<string, number>();
  const naxtByBr = new Map<string, number>();
  const cashLblKey = data.cashPaymentLabel.toLowerCase();
  for (const c of data.cashDeskPayments) {
    if (c.dateYmd !== data.reportDateYmd) continue;
    const bk = c.branch.toLowerCase();
    cashByBr.set(bk, (cashByBr.get(bk) ?? 0) + c.amount);
    if (c.paymentType.toLowerCase() === cashLblKey) naxtByBr.set(bk, (naxtByBr.get(bk) ?? 0) + c.amount);
  }
  const progByBr = new Map<string, number>();
  for (const p of data.programPayments) {
    if (p.dateYmd !== data.reportDateYmd) continue;
    const bk = p.branch.toLowerCase();
    progByBr.set(bk, (progByBr.get(bk) ?? 0) + p.amount);
  }
  const debtByBr = new Map<string, number>();
  for (const d of data.debtRows) {
    const bk = d.branch.toLowerCase();
    debtByBr.set(bk, (debtByBr.get(bk) ?? 0) + d.balance);
  }

  let totC = 0;
  let totD = 0;
  let totE = 0;
  let totG = 0;
  data.branches.forEach((br, i) => {
    const r = 4 + i;
    ws.getRow(r).height = 19;
    const bk = br.toLowerCase();
    const vc = round2(cashByBr.get(bk) ?? 0);
    const vd = round2(naxtByBr.get(bk) ?? 0);
    const ve = round2(progByBr.get(bk) ?? 0);
    const vf = round2(vc - ve);
    const vg = round2(Math.abs(debtByBr.get(bk) ?? 0));
    totC += vc;
    totD += vd;
    totE += ve;
    totG += vg;

    ws.getCell(`A${r}`).value = i + 1;
    ws.getCell(`B${r}`).value = safeText(br);
    ws.getCell(`C${r}`).value = ranges.hasCash
      ? fx(`SUMIFS(${KIRIM_SHEET}!$N$2:$N$${ranges.cashLastRow},${KIRIM_SHEET}!$O$2:$O$${ranges.cashLastRow},$A$2,${KIRIM_SHEET}!$J$2:$J$${ranges.cashLastRow},$B${r})`, vc)
      : 0;
    ws.getCell(`D${r}`).value = ranges.hasCash
      ? fx(`SUMIFS(${KIRIM_SHEET}!$N$2:$N$${ranges.cashLastRow},${KIRIM_SHEET}!$O$2:$O$${ranges.cashLastRow},$A$2,${KIRIM_SHEET}!$J$2:$J$${ranges.cashLastRow},$B${r},${KIRIM_SHEET}!$I$2:$I$${ranges.cashLastRow},$D$3)`, vd)
      : 0;
    ws.getCell(`E${r}`).value = ranges.hasPay
      ? fx(`SUMIFS(${KIRIM_SHEET}!$F$2:$F$${ranges.payLastRow},${KIRIM_SHEET}!$G$2:$G$${ranges.payLastRow},$A$2,${KIRIM_SHEET}!$A$2:$A$${ranges.payLastRow},$B${r})`, ve)
      : 0;
    ws.getCell(`F${r}`).value = fx(`C${r}-E${r}`, vf);
    ws.getCell(`G${r}`).value = ranges.hasDebt
      ? fx(`ABS(SUMIF(SAVDO_PLAN!$N$3:$N$${ranges.debtLastRow},$B${r},SAVDO_PLAN!$M$3:$M$${ranges.debtLastRow}))`, vg)
      : 0;

    const fill = i % 2 === 0 ? RES_COLORS.agentFill : RES_COLORS.white;
    setStyle(ws.getCell(`A${r}`), { fill, font: fontSpec(), align: alignSpec("center"), numFmt: FMT_INT, border: THIN_BORDER });
    setStyle(ws.getCell(`B${r}`), { fill, font: fontSpec({ bold: true }), align: alignSpec("left"), border: THIN_BORDER });
    for (const col of ["C", "D", "E", "F", "G"]) {
      setStyle(ws.getCell(`${col}${r}`), { fill, font: fontSpec(), align: alignSpec("right"), numFmt: FMT_MONEY, border: THIN_BORDER });
    }
  });

  const totRow = 4 + Math.max(data.branches.length, 1);
  ws.getRow(totRow).height = 22;
  ws.mergeCells(`A${totRow}:B${totRow}`);
  ws.getCell(`A${totRow}`).value = "Итого ";
  setStyle(ws.getCell(`A${totRow}`), { fill: RES_COLORS.totalFill, font: fontSpec({ bold: true }), align: alignSpec("center"), border: HEADER_BORDER });
  const lastBrRow = 4 + data.branches.length - 1;
  const sums: Array<[string, number]> = [["C", totC], ["D", totD], ["E", totE], ["F", totC - totE], ["G", totG]];
  for (const [col, val] of sums) {
    ws.getCell(`${col}${totRow}`).value = data.branches.length ? fx(`SUM(${col}4:${col}${lastBrRow})`, round2(val)) : 0;
    setStyle(ws.getCell(`${col}${totRow}`), { fill: RES_COLORS.totalFill, font: fontSpec({ bold: true }), align: alignSpec("right"), numFmt: FMT_MONEY, border: HEADER_BORDER });
  }
}
