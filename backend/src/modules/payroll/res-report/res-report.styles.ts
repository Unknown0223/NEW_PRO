import type ExcelJS from "exceljs";

/** Asl `РЕС_2026_09 ЗП (4).xlsx` (`NOYABR_2026`) rang va format palitrasi. */
export const RES_COLORS = {
  navy: "FF1F3864",
  groupBlue: "FF2E75B6",
  purple: "FF7030A0",
  gold: "FFFFD700",
  white: "FFFFFFFF",
  black: "FF000000",
  agentFill: "FFDEEAF1",
  svrFill: "FF8FAADC", // theme accent1 (#4472C4) tint +0.40
  sepFill: "FFD9E1F2",
  totalFill: "FFE2EFDA",
  softGray: "FFF2F2F2",
  border: "FFBFBFBF",
  borderDark: "FF808080",
  tabMain: "FF0070C0",
  tabKassa: "FF92D050",
  alertBg: "FFFFC7CE",
  alertFg: "FF9C0006",
  okBg: "FFC6EFCE",
  okFg: "FF006100",
  warnBg: "FFFFEB9C",
  warnFg: "FF9C6500"
} as const;

export const FMT_MONEY = '_-* #,##0_-;\\-* #,##0_-;_-* "-"??_-;_-@_-';
export const FMT_INT = "#,##0";
export const FMT_PCT = "0%";
export const FMT_DAY = "0.##";
export const FMT_DATE = "dd.mm.yyyy";

export const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: RES_COLORS.border } },
  bottom: { style: "thin", color: { argb: RES_COLORS.border } },
  left: { style: "thin", color: { argb: RES_COLORS.border } },
  right: { style: "thin", color: { argb: RES_COLORS.border } }
};

export const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: RES_COLORS.borderDark } },
  bottom: { style: "thin", color: { argb: RES_COLORS.borderDark } },
  left: { style: "thin", color: { argb: RES_COLORS.borderDark } },
  right: { style: "thin", color: { argb: RES_COLORS.borderDark } }
};

export function solidFill(argb: string): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

export function fontSpec(
  opts: { size?: number; bold?: boolean; color?: string; italic?: boolean; name?: string } = {}
): Partial<ExcelJS.Font> {
  return {
    name: opts.name ?? "Calibri",
    size: opts.size ?? 10,
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    color: { argb: opts.color ?? RES_COLORS.black }
  };
}

export function alignSpec(
  horizontal: ExcelJS.Alignment["horizontal"] = "center",
  wrapText = true,
  vertical: ExcelJS.Alignment["vertical"] = "middle"
): Partial<ExcelJS.Alignment> {
  return { horizontal, vertical, wrapText };
}

/** 1-based ustun indeksi → Excel harfi (1='A', 27='AA', 102='CX'). */
export function colLetter(n: number): string {
  let num = n;
  let s = "";
  while (num > 0) {
    const r = (num - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    num = Math.floor((num - 1) / 26);
  }
  return s;
}

/** Excel harfi → 1-based indeks ('A'=1, 'CX'=102). */
export function colIndex(letters: string): number {
  let n = 0;
  for (let i = 0; i < letters.length; i++) {
    n = n * 26 + (letters.charCodeAt(i) - 64);
  }
  return n;
}

/** Excel formula ichida varaq nomini xavfsiz qo'shtirnoqqa olish. */
export function quoteSheet(name: string): string {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return name;
  return `'${name.replace(/'/g, "''")}'`;
}

/** Formula ichida string literal. */
export function excelStr(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/** `YYYY-MM-DD` → ExcelJS uchun UTC yarim tun `Date` (haqiqiy Excel serial sanasi). */
export function ymdToExcelDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

/** Formula + oldindan hisoblangan kesh qiymati (recalc bo'lmagan viewerlar uchun). */
export function fx(formula: string, result: number | string | Date): ExcelJS.CellFormulaValue {
  const clean = formula.startsWith("=") ? formula.slice(1) : formula;
  return { formula: clean, result: typeof result === "number" && !Number.isFinite(result) ? 0 : result };
}

export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function setStyle(
  cell: ExcelJS.Cell,
  opts: {
    fill?: string;
    font?: Partial<ExcelJS.Font>;
    align?: Partial<ExcelJS.Alignment>;
    numFmt?: string;
    border?: Partial<ExcelJS.Borders> | null;
  }
): void {
  if (opts.fill) cell.fill = solidFill(opts.fill);
  if (opts.font) cell.font = opts.font;
  if (opts.align) cell.alignment = opts.align;
  if (opts.numFmt) cell.numFmt = opts.numFmt;
  if (opts.border !== null) cell.border = opts.border ?? THIN_BORDER;
}

/** Excel formula injection dan himoya (faqat foydalanuvchi matni uchun). */
export function safeText(value: string | null | undefined): string {
  const s = (value ?? "").trim();
  if (!s) return "";
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}
