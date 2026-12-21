import type ExcelJS from "exceljs";
import { EN_MONTH_NAMES, UZ_MONTH_SHEETS } from "./res-report.settings.pure";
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
  round2,
  safeText,
  setStyle,
  ymdToExcelDate
} from "./res-report.styles";
import type { ResReportData } from "./res-report.types";

/** `SAVDO_PLAN` varag'i: `A:J` yetkazilgan zakaz/vazvratlar, `K` (yashirin AKB yordamchi), `L:N` Qarzdorlik, `P:...` KPI matritsa. */
export function buildSavdoPlanSheet(wb: ExcelJS.Workbook, data: ResReportData): {
  salesLastRow: number;
  hasSales: boolean;
  debtLastRow: number;
  hasDebt: boolean;
} {
  const ws = wb.addWorksheet("SAVDO_PLAN", {
    views: [{ state: "frozen", ySplit: 1, showGridLines: true }]
  });

  const baseWidths = [18, 14, 24, 14, 14, 20, 16, 16, 15, 22, 6, 14, 16, 18, 3, 14, 30, 18];
  baseWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
  ws.getColumn(11).hidden = true; // K: yordamchi AKB ustuni

  const headers = [
    "Дилер",
    "Дата доставки",
    "Тип заказа",
    "ИД клиента",
    "Код агента",
    "Категория продукта",
    "Код продукта",
    "Тип цены",
    "Сумма",
    "KPI",
    "AKB_FLAG"
  ];
  ws.getRow(1).height = 24;
  headers.forEach((h, i) => {
    const c = ws.getCell(1, i + 1);
    c.value = h;
    setStyle(c, { fill: RES_COLORS.navy, font: fontSpec({ size: 9.5, bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  });

  data.salesRows.forEach((row, i) => {
    const r = i + 2;
    ws.getCell(r, 1).value = safeText(row.branch);
    const dtCell = ws.getCell(r, 2);
    dtCell.value = ymdToExcelDate(row.dateYmd);
    dtCell.numFmt = FMT_DATE;
    ws.getCell(r, 3).value = safeText(row.orderType);
    ws.getCell(r, 4).value = safeText(row.clientCode);
    ws.getCell(r, 5).value = safeText(row.agentCode);
    ws.getCell(r, 6).value = safeText(row.category);
    ws.getCell(r, 7).value = safeText(row.productCode);
    ws.getCell(r, 8).value = safeText(row.priceType);
    const amtCell = ws.getCell(r, 9);
    amtCell.value = round2(row.amount);
    amtCell.numFmt = FMT_MONEY;
    ws.getCell(r, 10).value = safeText(row.kpiGroup);
    ws.getCell(r, 11).value = fx(
      `IF(AND(C${r}="Заказ",E${r}<>"",D${r}<>"",COUNTIFS($E$2:E${r},E${r},$D$2:D${r},D${r},$C$2:C${r},"Заказ")=1),1,0)`,
      row.isFirstActiveClientOrder ? 1 : 0
    );
  });

  // `L1:N...` — Qarzdorlik (manfiy balans, kanonik filial nomi)
  ws.getCell("L1").value = "Qarzdorlik";
  ws.mergeCells("L1:N1");
  setStyle(ws.getCell("L1"), { fill: RES_COLORS.purple, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  ["Kod agent", "Summa", "Filial"].forEach((h, i) => {
    const c = ws.getCell(2, 12 + i);
    c.value = h;
    setStyle(c, { fill: RES_COLORS.navy, font: fontSpec({ size: 9, bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  });
  data.debtRows.forEach((d, i) => {
    const r = i + 3;
    ws.getCell(r, 12).value = safeText(d.agentCode);
    const s = ws.getCell(r, 13);
    s.value = round2(d.balance);
    s.numFmt = FMT_MONEY;
    ws.getCell(r, 14).value = safeText(d.branch);
  });

  // `P:...` — Mahsulot × Filial KPI ma'lumotnomasi (asl andoza)
  ["1С код", "Название", "Группа", ...data.matrixBranches].forEach((h, i) => {
    const col = 16 + i;
    if (i >= 3) ws.getColumn(col).width = 20;
    const c = ws.getCell(1, col);
    c.value = safeText(h);
    setStyle(c, { fill: RES_COLORS.groupBlue, font: fontSpec({ size: 9, bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  });
  data.kpiMatrix.forEach((m, i) => {
    const r = i + 2;
    ws.getCell(r, 16).value = safeText(m.productCode);
    ws.getCell(r, 17).value = safeText(m.productName);
    ws.getCell(r, 18).value = safeText(m.groupName);
    data.matrixBranches.forEach((br, bi) => {
      const v = m.kpiByBranch[br] ?? "";
      if (v) ws.getCell(r, 19 + bi).value = safeText(v);
    });
  });

  if (data.salesRows.length > 0) {
    ws.autoFilter = `A1:J${data.salesRows.length + 1}`;
  }

  return {
    salesLastRow: Math.max(2, data.salesRows.length + 1),
    hasSales: data.salesRows.length > 0,
    debtLastRow: Math.max(3, data.debtRows.length + 2),
    hasDebt: data.debtRows.length > 0
  };
}

/** `KIRIM SUMMALARI ` varag'i (nom oxiridagi bo'shliq asl andoza mosligi uchun saqlanadi). */
export function buildKirimSheet(wb: ExcelJS.Workbook, data: ResReportData): {
  payLastRow: number;
  hasPay: boolean;
  cashLastRow: number;
  hasCash: boolean;
} {
  const ws = wb.addWorksheet("KIRIM SUMMALARI ", {
    views: [{ state: "frozen", ySplit: 1, showGridLines: true }]
  });

  const widths = [18, 6, 6, 6, 15, 16, 14, 3, 16, 18, 10, 12, 8, 16, 14];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
  ws.getRow(1).height = 24;

  const progHeaders = ["ФИЛИАЛ", "Столбец1", "Столбец2", "Столбец3", "КОД АГЕНТА", "СУММА", "ДАТА"];
  progHeaders.forEach((h, i) => {
    const c = ws.getCell(1, i + 1);
    c.value = h;
    setStyle(c, { fill: RES_COLORS.navy, font: fontSpec({ size: 9, bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  });

  data.programPayments.forEach((p, i) => {
    const r = i + 2;
    ws.getCell(r, 1).value = safeText(p.branch);
    ws.getCell(r, 5).value = safeText(p.agentCode);
    const amt = ws.getCell(r, 6);
    amt.value = round2(p.amount);
    amt.numFmt = FMT_MONEY;
    const dt = ws.getCell(r, 7);
    dt.value = ymdToExcelDate(p.dateYmd);
    dt.numFmt = FMT_DATE;
  });

  const cashHeaders = ["Показатель", "Филиал", "Дата.Year", "Дата.Month", "Дата.Day", "Сумма_число", "TIME"];
  cashHeaders.forEach((h, i) => {
    const c = ws.getCell(1, 9 + i);
    c.value = h;
    setStyle(c, { fill: RES_COLORS.groupBlue, font: fontSpec({ size: 9, bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
  });

  const monthArrFormula = '{"January","February","March","April","May","June","July","August","September","October","November","December"}';
  data.cashDeskPayments.forEach((c, i) => {
    const r = i + 2;
    const [yy, mm, dd] = c.dateYmd.split("-").map(Number);
    ws.getCell(r, 9).value = safeText(c.paymentType);
    ws.getCell(r, 10).value = safeText(c.branch);
    ws.getCell(r, 11).value = yy!;
    ws.getCell(r, 12).value = EN_MONTH_NAMES[(mm ?? 1) - 1] ?? "January";
    ws.getCell(r, 13).value = dd!;
    const amt = ws.getCell(r, 14);
    amt.value = round2(c.amount);
    amt.numFmt = FMT_MONEY;
    const tm = ws.getCell(r, 15);
    tm.value = fx(`DATE(K${r},MATCH(L${r},${monthArrFormula},0),M${r})`, ymdToExcelDate(c.dateYmd));
    tm.numFmt = FMT_DATE;
  });

  if (data.programPayments.length > 0) {
    ws.autoFilter = `A1:G${data.programPayments.length + 1}`;
  }

  return {
    payLastRow: Math.max(2, data.programPayments.length + 1),
    hasPay: data.programPayments.length > 0,
    cashLastRow: Math.max(2, data.cashDeskPayments.length + 1),
    hasCash: data.cashDeskPayments.length > 0
  };
}

/** `PLAN` varag'i: regionlar (`Vodiy`, `Voha`, ...) kesimidagi oylik KPI rejalar (dinamik `kpiCount`). */
export function buildPlanSheet(wb: ExcelJS.Workbook, data: ResReportData, kpiCount = 4): { planLastRow: number; hasPlan: boolean } {
  const K = Math.max(1, kpiCount);
  const totalCol = 4 + K;
  const lastKpiLetter = colLetter(3 + K);
  const totalLetter = colLetter(totalCol);
  const ws = wb.addWorksheet("PLAN", {
    views: [{ state: "frozen", ySplit: 2, showGridLines: true }],
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const widths = [18, 15, 26, ...new Array<number>(K).fill(18), 18];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  ws.getRow(1).height = 24;
  ws.getCell("B1").value = `${UZ_MONTH_SHEETS[data.month - 1] ?? data.month} ${data.year}`;
  setStyle(ws.getCell("B1"), { font: fontSpec({ size: 12, bold: true, color: RES_COLORS.navy }), align: alignSpec("left"), border: null });

  let row = 2;
  const regionTotalRows: number[] = [];
  let grandTotal = 0;

  for (const block of data.planBlocks) {
    ws.getRow(row).height = 22;
    const hdrLabels = Array.from({ length: K }, (_, k) => block.kpiHeaders[k] || `KPI_${k + 1}`);
    const hdr = ["Регион", "Смарт код", "ФИО", ...hdrLabels, "План Тотал"];
    hdr.forEach((h, i) => {
      const c = ws.getCell(row, i + 1);
      c.value = safeText(h);
      setStyle(c, { fill: RES_COLORS.navy, font: fontSpec({ size: 9.5, bold: true, color: RES_COLORS.white }), align: alignSpec("center"), border: HEADER_BORDER });
    });
    row++;

    const regionRow = row++;
    regionTotalRows.push(regionRow);
    const svrRows: number[] = [];
    const regSums = new Array<number>(K).fill(0);

    for (const team of block.teams) {
      const firstAg = row;
      const tSums = new Array<number>(K).fill(0);
      for (const ag of team.agents) {
        const r = row++;
        ws.getRow(r).height = 18;
        ws.getCell(r, 1).value = safeText(team.branch);
        ws.getCell(r, 2).value = safeText(ag.code);
        ws.getCell(r, 3).value = safeText(ag.fullName);
        let s = 0;
        for (let k = 0; k < K; k++) {
          const v = round2(ag.plans[k] ?? 0);
          ws.getCell(r, 4 + k).value = v;
          ws.getCell(r, 4 + k).numFmt = FMT_MONEY;
          s += v;
          tSums[k]! += v;
          regSums[k]! += v;
        }
        ws.getCell(r, totalCol).value = fx(`SUM(D${r}:${lastKpiLetter}${r})`, round2(s));
        ws.getCell(r, totalCol).numFmt = FMT_MONEY;
        for (let c = 1; c <= totalCol; c++) {
          setStyle(ws.getCell(r, c), { fill: RES_COLORS.agentFill, font: fontSpec(), align: alignSpec(c === 3 ? "left" : c >= 4 ? "right" : "center"), border: THIN_BORDER });
        }
      }
      const lastAg = row - 1;
      const sr = row++;
      svrRows.push(sr);
      ws.getRow(sr).height = 20;
      ws.getCell(sr, 1).value = safeText(team.branch);
      ws.getCell(sr, 2).value = safeText(team.supervisor.code);
      ws.getCell(sr, 3).value = safeText(team.supervisor.fullName);
      let ts = 0;
      for (let k = 0; k < K; k++) {
        const col = colLetter(4 + k);
        const v = round2(tSums[k] ?? 0);
        ws.getCell(sr, 4 + k).value = lastAg >= firstAg ? fx(`SUM(${col}${firstAg}:${col}${lastAg})`, v) : 0;
        ws.getCell(sr, 4 + k).numFmt = FMT_MONEY;
        ts += v;
      }
      ws.getCell(sr, totalCol).value = fx(`SUM(D${sr}:${lastKpiLetter}${sr})`, round2(ts));
      ws.getCell(sr, totalCol).numFmt = FMT_MONEY;
      for (let c = 1; c <= totalCol; c++) {
        setStyle(ws.getCell(sr, c), { fill: RES_COLORS.svrFill, font: fontSpec({ bold: true, color: RES_COLORS.white }), align: alignSpec(c === 3 ? "left" : c >= 4 ? "right" : "center"), border: HEADER_BORDER });
      }
    }

    ws.getRow(regionRow).height = 21;
    ws.getCell(regionRow, 1).value = safeText(block.region);
    let rs = 0;
    for (let k = 0; k < K; k++) {
      const col = colLetter(4 + k);
      const v = round2(regSums[k] ?? 0);
      ws.getCell(regionRow, 4 + k).value = svrRows.length ? fx(svrRows.map((x) => `${col}${x}`).join("+"), v) : 0;
      ws.getCell(regionRow, 4 + k).numFmt = FMT_MONEY;
      rs += v;
    }
    grandTotal += rs;
    ws.getCell(regionRow, totalCol).value = fx(`SUM(D${regionRow}:${lastKpiLetter}${regionRow})`, round2(rs));
    ws.getCell(regionRow, totalCol).numFmt = FMT_MONEY;
    for (let c = 1; c <= totalCol; c++) {
      setStyle(ws.getCell(regionRow, c), { fill: RES_COLORS.totalFill, font: fontSpec({ bold: true }), align: alignSpec(c >= 4 ? "right" : "left"), border: HEADER_BORDER });
    }
    row++;
  }

  const h1 = ws.getCell(`${totalLetter}1`);
  h1.value = regionTotalRows.length ? fx(regionTotalRows.map((r) => `${totalLetter}${r}`).join("+"), round2(grandTotal)) : 0;
  setStyle(h1, { fill: RES_COLORS.totalFill, font: fontSpec({ size: 11, bold: true }), align: alignSpec("right"), numFmt: FMT_MONEY, border: HEADER_BORDER });
  ws.getCell("C1").value = `Jami: ${data.teams.reduce((a, t) => a + t.agents.length, 0)} TP`;
  setStyle(ws.getCell("C1"), { font: fontSpec({ italic: true }), numFmt: FMT_INT, border: null });

  const planLastRow = Math.max(2, row - 1);
  return { planLastRow, hasPlan: data.planBlocks.some((b) => b.teams.length > 0) };
}
