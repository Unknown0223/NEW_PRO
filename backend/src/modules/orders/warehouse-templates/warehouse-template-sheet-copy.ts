import type ExcelJS from "exceljs";

/** Shablon varag‘ini (qiymat + uslub + merge + sahifa) hujayra bo‘yicha ko‘chirish. */
export function copyWorksheetInto(
  out: ExcelJS.Workbook,
  src: ExcelJS.Worksheet,
  name: string
): ExcelJS.Worksheet {
  const dest = out.addWorksheet(name);

  src.columns.forEach((col, idx) => {
    if (!col) return;
    const d = dest.getColumn(idx + 1);
    if (col.width != null) d.width = col.width;
    if (col.hidden != null) d.hidden = col.hidden;
  });

  src.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const destRow = dest.getRow(rowNumber);
    if (row.height != null) destRow.height = row.height;
    if (row.hidden) destRow.hidden = true;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const destCell = destRow.getCell(colNumber);
      destCell.value = cell.value;
      if (cell.style) destCell.style = { ...cell.style };
    });
    destRow.commit();
  });

  const merges = (src.model as { merges?: string[] } | undefined)?.merges ?? [];
  for (const ref of merges) {
    try {
      dest.mergeCells(ref);
    } catch {
      /* ustma-ust */
    }
  }

  if (src.pageSetup) {
    const ps = { ...src.pageSetup } as ExcelJS.PageSetup & {
      horizontalDpi?: number;
      verticalDpi?: number;
    };
    if (ps.horizontalDpi != null && (ps.horizontalDpi > 100_000 || ps.horizontalDpi < 0)) {
      Reflect.deleteProperty(ps, "horizontalDpi");
    }
    if (ps.verticalDpi != null && (ps.verticalDpi > 100_000 || ps.verticalDpi < 0)) {
      Reflect.deleteProperty(ps, "verticalDpi");
    }
    dest.pageSetup = ps;
  }
  if (src.views?.length) {
    dest.views = JSON.parse(JSON.stringify(src.views)) as ExcelJS.Worksheet["views"];
  }

  return dest;
}
