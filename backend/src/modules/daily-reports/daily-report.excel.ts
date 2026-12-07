import ExcelJS from "exceljs";
import {
  formatReportDate,
  type KassaSheet,
  type PieceCell,
  type SalesSheet
} from "./daily-report.pure";

const HEAD = "FFE7E2D8";
const KIRIM = "FFD7EFE2";
const NAXT = "FFD7E6F4";
const DEBT = "FFF3E4D4";
const TOTAL = "FFFFE7A8";
const INK = "FF1C2430";

function paint(cell: ExcelJS.Cell, fill: string, bold = false) {
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
  cell.font = { name: "Calibri", size: 11, bold, color: { argb: INK } };
  cell.alignment = { vertical: "middle", horizontal: "right" };
  cell.border = {
    top: { style: "thin", color: { argb: "FFD9D3C7" } },
    left: { style: "thin", color: { argb: "FFD9D3C7" } },
    bottom: { style: "thin", color: { argb: "FFD9D3C7" } },
    right: { style: "thin", color: { argb: "FFD9D3C7" } }
  };
}

function money(cell: ExcelJS.Cell, value: number | null, fill?: string, bold = false) {
  cell.value = value == null ? "—" : value;
  if (typeof value === "number") cell.numFmt = "#,##0";
  paint(cell, fill ?? "FFFFFFFF", bold);
}

function text(cell: ExcelJS.Cell, value: string, fill: string, bold = false) {
  cell.value = value;
  paint(cell, fill, bold);
  cell.alignment = { vertical: "middle", horizontal: "left" };
}

function dateBanner(ws: ExcelJS.Worksheet, iso: string, cols: number) {
  ws.mergeCells(1, 1, 1, cols);
  const cell = ws.getCell(1, 1);
  cell.value = formatReportDate(iso);
  cell.font = { name: "Calibri", size: 16, bold: true, color: { argb: INK } };
  cell.alignment = { horizontal: "center" };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEAE1" } };
  ws.getRow(1).height = 24;
}

export async function buildKassaWorkbook(iso: string, sheet: KassaSheet): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Kassa");
  dateBanner(ws, iso, 5);
  const headers = ["№", "Филиал", "Кирим Касса", "Naxt", "Дебиторка"];
  const fills = [HEAD, HEAD, KIRIM, NAXT, DEBT];
  headers.forEach((label, i) => {
    const cell = ws.getCell(2, i + 1);
    text(cell, label, fills[i] ?? HEAD, true);
    if (i > 1) cell.alignment = { horizontal: "right" };
  });
  sheet.rows.forEach((row, idx) => {
    const r = idx + 3;
    text(ws.getCell(r, 1), String(row.n), "FFFFFFFF");
    text(ws.getCell(r, 2), row.branch, "FFFFFFFF");
    money(ws.getCell(r, 3), row.kirim);
    money(ws.getCell(r, 4), row.naxt);
    money(ws.getCell(r, 5), row.debt);
  });
  const totalRow = sheet.rows.length + 3;
  text(ws.getCell(totalRow, 1), "", TOTAL, true);
  text(ws.getCell(totalRow, 2), "Итого", TOTAL, true);
  money(ws.getCell(totalRow, 3), sheet.totals.kirim || null, TOTAL, true);
  money(ws.getCell(totalRow, 4), sheet.totals.naxt || null, TOTAL, true);
  money(ws.getCell(totalRow, 5), sheet.totals.debt || null, TOTAL, true);
  ws.columns = [{ width: 6 }, { width: 22 }, { width: 16 }, { width: 16 }, { width: 16 }];
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function pieceValue(cell: PieceCell | undefined, side: "naqt" | "konsignatsiya"): number | null {
  const n = cell?.[side] ?? 0;
  return n > 0 ? n : null;
}

export async function buildSalesWorkbook(iso: string, sheet: SalesSheet): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Savdo");
  const pieceCols = Math.max(1, sheet.categories.length * 2);
  const width = Math.max(3, 1 + pieceCols);
  dateBanner(ws, iso, width);
  text(ws.getCell(3, 1), "Filial", HEAD, true);
  text(ws.getCell(3, 2), "Savdo", HEAD, true);
  ws.getCell(3, 2).alignment = { horizontal: "right" };
  text(ws.getCell(3, 3), "Kirim", KIRIM, true);
  ws.getCell(3, 3).alignment = { horizontal: "right" };
  sheet.moneyRows.forEach((row, i) => {
    const r = 4 + i;
    text(ws.getCell(r, 1), row.branch, "FFFFFFFF");
    money(ws.getCell(r, 2), row.savdo);
    money(ws.getCell(r, 3), row.kirim, KIRIM);
  });
  const moneyTotal = 4 + sheet.moneyRows.length;
  text(ws.getCell(moneyTotal, 1), "Итого", TOTAL, true);
  money(ws.getCell(moneyTotal, 2), sheet.moneyTotals.savdo || null, TOTAL, true);
  money(ws.getCell(moneyTotal, 3), sheet.moneyTotals.kirim || null, TOTAL, true);

  const head = moneyTotal + 2;
  text(ws.getCell(head, 1), "Tovarlar, dona", HEAD, true);
  sheet.categories.forEach((category, i) => {
    const col = 2 + i * 2;
    ws.mergeCells(head + 1, col, head + 1, col + 1);
    const group = ws.getCell(head + 1, col);
    text(group, category, HEAD, true);
    group.alignment = { horizontal: "center" };
    text(ws.getCell(head + 2, col), "Naqt", NAXT, true);
    ws.getCell(head + 2, col).alignment = { horizontal: "center" };
    text(ws.getCell(head + 2, col + 1), "Konsignatsiya", DEBT, true);
    ws.getCell(head + 2, col + 1).alignment = { horizontal: "center" };
  });
  const firstData = head + 3;
  sheet.pieceRows.forEach((row, i) => {
    const r = firstData + i;
    text(ws.getCell(r, 1), row.branch, "FFFFFFFF", true);
    sheet.categories.forEach((category, c) => {
      const cell = row.cells[category];
      money(ws.getCell(r, 2 + c * 2), pieceValue(cell, "naqt"));
      money(ws.getCell(r, 3 + c * 2), pieceValue(cell, "konsignatsiya"));
    });
  });
  const pieceTotal = firstData + sheet.pieceRows.length;
  text(ws.getCell(pieceTotal, 1), "Итого", TOTAL, true);
  sheet.categories.forEach((category, c) => {
    const total = sheet.pieceTotals[category];
    money(ws.getCell(pieceTotal, 2 + c * 2), pieceValue(total, "naqt"), TOTAL, true);
    money(ws.getCell(pieceTotal, 3 + c * 2), pieceValue(total, "konsignatsiya"), TOTAL, true);
  });
  ws.getColumn(1).width = 22;
  for (let i = 2; i <= width; i += 1) ws.getColumn(i).width = 14;
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
