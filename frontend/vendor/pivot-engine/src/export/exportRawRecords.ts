import * as XLSX from "xlsx";

export type RawRecordColumn = {
  id: string;
  label: string;
};

export type ExportRawRecordsOptions = {
  filename?: string;
  sheetName?: string;
};

function parseMoneyish(raw: string): number | null {
  let s = raw.trim();
  if (!s || /[a-zA-Zа-яА-ЯёЁ_]/.test(s)) return null;
  if (/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}/.test(s)) return null;
  s = s.replace(/^[−–—]/u, "-");
  const normalized = s.replace(/[\s\u00A0\u202F]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const intPart = normalized.replace(/^-/, "").split(".")[0] ?? "";
  if (intPart.length >= 11) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function formatExportCell(value: unknown): string | number {
  if (value == null) return "";
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? 1 : 0;
  const raw = String(value).trim();
  const n = parseMoneyish(raw);
  return n === null ? raw : n;
}

/** Drill-through yoki xom qatorlarni Excel/CSV ga eksport qilish. */
export function exportRawRecordsToExcel(
  records: Record<string, unknown>[],
  columns: RawRecordColumn[],
  options: ExportRawRecordsOptions = {}
): void {
  const sheetName = options.sheetName ?? "Drill-through";
  const filename = options.filename ?? "drill-through.xlsx";

  const header = columns.map((c) => c.label);
  const rows = records.map((record) =>
    columns.map((col) => formatExportCell(record[col.id]))
  );

  const worksheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}

/** Oddiy CSV yuklab olish (Excel kutubxonasiz fallback). */
export function exportRawRecordsToCsv(
  records: Record<string, unknown>[],
  columns: RawRecordColumn[],
  options: { filename?: string } = {}
): void {
  const filename = options.filename ?? "drill-through.csv";

  const escape = (value: string) => {
    if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
    return value;
  };

  const lines = [
    columns.map((c) => escape(c.label)).join(","),
    ...records.map((record) =>
      columns.map((col) => escape(String(formatExportCell(record[col.id])))).join(",")
    )
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
