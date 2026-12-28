/**
 * Excel eksport: pul/miqdor stringlarini haqiqiy number qilib yozish.
 * Telefon (11+ raqam), kod, sana, izoh matni — text qoladi.
 * (frontend/lib/excel-cell-value.pure.ts bilan bir xil.)
 */

export function parseExcelNumber(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  if (/[a-zA-Zа-яА-ЯёЁ_]/.test(s)) return null;
  if (/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}/.test(s)) return null;
  s = s.replace(/^[−–—]/u, "-");
  const normalized = s.replace(/[\s\u00A0\u202F]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const intPart = normalized.replace(/^-/, "").split(".")[0] ?? "";
  if (intPart.length >= 11) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function coerceExcelCell(
  cell: string | number | boolean | null | undefined
): string | number | boolean {
  if (cell == null) return "";
  if (typeof cell === "boolean") return cell;
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : "";
  const raw = String(cell).normalize("NFC").trim();
  if (!raw) return "";
  const n = parseExcelNumber(raw);
  return n === null ? raw : n;
}

export function coerceExcelAoa(
  aoa: (string | number | boolean | null | undefined)[][]
): (string | number | boolean)[][] {
  return aoa.map((line) => line.map((cell) => coerceExcelCell(cell)));
}
