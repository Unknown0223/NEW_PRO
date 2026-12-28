import ExcelJS from "exceljs";
import type { NakladnoyLine } from "./order-nakladnoy-xlsx.types";
import { applyBorderRange, FILL_HEADER_GREY } from "./order-nakladnoy-xlsx.format";

const MONEY_FMT = "#,##0";
const ROW_PT = 13;
const TOTAL_MONEY_CHARS = 20;
const PRODUCT_NAME_CHARS = 16;

function wrappedLineCount(value: string, charsPerLine: number): number {
  return value
    .split("\n")
    .reduce((n, part) => n + Math.max(1, Math.ceil(part.trim().length / charsPerLine)), 0);
}

export function writeConsignmentColHeaders(
  sheet: ExcelJS.Worksheet,
  r: number,
  c0: number,
  cEnd: number
) {
  const hdr = ["№", "НАИМЕНОВАНИЕ", "БЛОК", "КОЛ-ВО", "ЦЕНА", "СУММА"];
  hdr.forEach((h, i) => {
    const cell = sheet.getCell(r, c0 + i);
    cell.value = h;
    cell.font = { bold: true, size: 7, color: { argb: "FF5A6570" } };
    cell.fill = FILL_HEADER_GREY;
    cell.alignment = { horizontal: i === 1 ? "left" : "right", vertical: "middle" };
  });
  sheet.getRow(r).height = ROW_PT;
  applyBorderRange(sheet, r, c0, r, cEnd);
}

export function writeConsignmentProductRow(
  sheet: ExcelJS.Worksheet,
  r: number,
  c0: number,
  cEnd: number,
  n: number,
  ln: NakladnoyLine
) {
  sheet.getCell(r, c0).value = n;
  sheet.getCell(r, c0 + 1).value = ln.name;
  sheet.getCell(r, c0 + 2).value = ln.qty;
  sheet.getCell(r, c0 + 3).value = ln.qty;
  sheet.getCell(r, c0 + 4).value = ln.price;
  sheet.getCell(r, c0 + 4).numFmt = MONEY_FMT;
  sheet.getCell(r, c0 + 5).value = ln.sum;
  sheet.getCell(r, c0 + 5).numFmt = MONEY_FMT;
  for (let i = 0; i < 6; i++) {
    const cell = sheet.getCell(r, c0 + i);
    cell.font = { size: 9 };
    cell.alignment = {
      horizontal: i === 1 ? "left" : "right",
      vertical: "middle",
      wrapText: i === 1
    };
  }
  const nameLines = Math.min(3, wrappedLineCount(ln.name ?? "", PRODUCT_NAME_CHARS));
  sheet.getRow(r).height = Math.max(ROW_PT, 11 * nameLines + 1);
  applyBorderRange(sheet, r, c0, r, cEnd);
}

export function writeConsignmentTotalRow(
  sheet: ExcelJS.Worksheet,
  r: number,
  c0: number,
  cEnd: number,
  label: string,
  block: number,
  qty: number,
  money: string
) {
  sheet.getCell(r, c0 + 1).value = label;
  sheet.getCell(r, c0 + 1).font = { bold: true };
  sheet.getCell(r, c0 + 2).value = block;
  sheet.getCell(r, c0 + 3).value = qty;
  sheet.mergeCells(r, c0 + 4, r, c0 + 5);
  sheet.getCell(r, c0 + 4).value = money;
  for (let i = 0; i < 6; i++) {
    const cell = sheet.getCell(r, c0 + i);
    cell.font = { bold: true };
    cell.alignment = {
      horizontal: i === 1 ? "left" : "right",
      vertical: "middle",
      wrapText: i === 1 || i === 4
    };
  }
  const lines = Math.max(
    wrappedLineCount(label, PRODUCT_NAME_CHARS),
    wrappedLineCount(money, TOTAL_MONEY_CHARS)
  );
  sheet.getRow(r).height = Math.max(ROW_PT, 11 * Math.min(2, lines) + 1);
  applyBorderRange(sheet, r, c0, r, cEnd);
}
