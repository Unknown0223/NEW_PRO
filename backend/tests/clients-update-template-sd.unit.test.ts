import { existsSync, readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import * as XLSX from "xlsx";
import {
  UPDATE_TEMPLATE_HEADER_FILL_ARGB,
  UPDATE_TEMPLATE_HEADER_FONT_ARGB,
  UPDATE_TEMPLATE_TEAM_SECTION_TITLE,
  buildClientUpdateTemplateHeaderWorkbookBuffer
} from "../src/modules/clients/clients.import.templates";
import {
  buildColIndexFromHeaderRow,
  findImportTableInWorkbook,
  sheetToRowsMatrix
} from "../src/modules/clients/clients.import.runtime";

const SD_SAMPLE =
  "c:/Users/UNKNOWN/Downloads/Telegram Desktop/Обновление клиентов с Excel (17).xlsx";

describe("client update template SD layout", () => {
  it("writes 3 frozen header rows, merges, dark-blue fill and white font", async () => {
    const buf = await buildClientUpdateTemplateHeaderWorkbookBuffer({
      directionLabels: ["", "", "", "APTEKA001", ""]
    });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.worksheets[0];
    expect(ws.name).toBe("KPI");
    expect(ws.views?.[0]).toMatchObject({ state: "frozen", ySplit: 3 });
    expect(ws.getCell(1, 1).value).toBe("Клиент");
    expect(ws.getCell(1, 24).value).toBe(UPDATE_TEMPLATE_TEAM_SECTION_TITLE);
    expect(ws.getCell(2, 1).value).toBe("Основные данные");
    expect(ws.getCell(2, 33).value).toBe("APTEKA001");
    expect(ws.getCell(3, 1).value).toBe("ИД");
    expect(ws.getCell(3, 2).value).toBe("Наименование");
    expect(ws.getCell(3, 24).value).toBe("Агент");
    expect(ws.getCell(3, 25).value).toBe("Агент день");
    expect(ws.getCell(3, 26).value).toBe("Экспедитор");
    expect(ws.getCell(3, 27).value).toBe("Агент");

    for (const rowNum of [1, 2, 3]) {
      const cell = ws.getCell(rowNum, 1);
      expect(cell.fill).toMatchObject({
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: UPDATE_TEMPLATE_HEADER_FILL_ARGB }
      });
      expect(cell.font?.color).toMatchObject({ argb: UPDATE_TEMPLATE_HEADER_FONT_ARGB });
      expect(cell.font?.bold).toBe(true);
    }

    const merges = ws.model.merges ?? [];
    expect(merges.some((m) => String(m).startsWith("A1:") || m === "A1:W1")).toBe(true);
  });

  it("import accepts generated 3-row template (header row 3, bare agent slots)", async () => {
    const buf = await buildClientUpdateTemplateHeaderWorkbookBuffer({
      directionLabels: ["DirA"]
    });
    const wb = XLSX.read(buf, { type: "buffer", cellDates: true });
    const table = findImportTableInWorkbook(wb);
    expect(table).not.toBeNull();
    expect(table!.headerRowIdx).toBe(2);
    expect(table!.colIndexByKey.client_db_id).toBe(0);
    expect(table!.colIndexByKey.name).toBe(1);
    expect(table!.colIndexByKey.import_agent_1).toBe(23);
    expect(table!.colIndexByKey.import_agent_1_days).toBe(24);
    expect(table!.colIndexByKey.import_expeditor_1).toBe(25);
    expect(table!.colIndexByKey.import_agent_2).toBe(26);
  });

  it("import accepts Telegram SD sample when present", () => {
    if (!existsSync(SD_SAMPLE)) return;
    const wb = XLSX.read(readFileSync(SD_SAMPLE), { type: "buffer", cellDates: true, sheetStubs: true });
    const table = findImportTableInWorkbook(wb);
    expect(table).not.toBeNull();
    expect(table!.headerRowIdx).toBe(2);
    expect(table!.colIndexByKey.client_db_id).toBe(0);
    expect(table!.colIndexByKey.name).toBe(1);
    expect(table!.colIndexByKey.import_agent_1).toBe(23);
    expect(table!.colIndexByKey.import_agent_1_days).toBe(24);
    expect(table!.colIndexByKey.import_expeditor_1).toBe(25);
    expect(table!.colIndexByKey.import_agent_4).toBe(32);
    expect(table!.colIndexByKey.import_expeditor_5).toBe(37);

    const rows = sheetToRowsMatrix(wb.Sheets[table!.sheetName]!);
    expect(buildColIndexFromHeaderRow(rows[0])).not.toBeNull(); // «Клиент» → name
    expect(table!.headerRowIdx).toBe(2); // but scored field row wins
  });
});
