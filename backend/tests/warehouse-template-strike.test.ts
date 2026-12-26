import ExcelJS from "exceljs";
import { existsSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { resolveBackendAsset } from "../src/lib/backend-assets";
import {
  repairWorkbookBeforeWrite,
  stripStrikethroughFonts
} from "../src/modules/orders/warehouse-templates/warehouse-template-repair";

/** Avval strike=true bo‘lgan andozalar — regressiya. */
const PREVIOUSLY_STRUCK_ASSETS = [
  "warehouse/110-wh-1.1.xlsx",
  "warehouse/112-wh-1.1.2.xlsx",
  "warehouse/410-wh-4.1.xlsx",
  "warehouse/411-wh-4.1.1.xlsx",
  "warehouse/412-wh-4.1.2.xlsx",
  "warehouse/600-wh-6.0.xlsx",
  "warehouse/601-wh-6.0.1.xlsx",
  "loading/200-zagruz-2.0.xlsx",
  "loading/300-zagruz-3.0.xlsx",
  "loading/401-zagruz-4.0.1.xlsx",
  "loading/511-zagruz-5.1.1.xlsx",
  "loading/512-zagruz-5.1.2.xlsx",
  "loading/513-zagruz-5.1.3.xlsx",
  "loading/514-zagruz-5.1.4.xlsx",
  "loading/515-zagruz-5.1.5.xlsx",
  "loading/516-zagruz-5.1.6.xlsx",
  "loading/517-zagruz-5.1.7.xlsx",
  "loading/518-zagruz-5.1.8.xlsx",
  "loading/519-zagruz-5.1.9.xlsx"
] as const;

async function countStrikeInFile(file: string): Promise<number> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  let n = 0;
  for (const ws of wb.worksheets) {
    ws.eachRow({ includeEmpty: true }, (row) => {
      row.eachCell({ includeEmpty: true }, (cell) => {
        if (cell.font?.strike) n++;
        const v = cell.value;
        if (v && typeof v === "object" && "richText" in v) {
          for (const p of (v as ExcelJS.CellRichTextValue).richText) {
            if (p.font?.strike) n++;
          }
        }
      });
    });
  }
  return n;
}

describe("stripStrikethroughFonts", () => {
  it("removes cell and richText strikethrough before write", () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Заказ");
    ws.getCell("A1").value = "Накладная";
    ws.getCell("A1").font = { bold: true, strike: true, size: 11 };
    ws.getCell("B2").value = {
      richText: [{ text: "POMPI", font: { strike: true, size: 11 } }, { text: " GIGA" }]
    };

    expect(ws.getCell("A1").font?.strike).toBe(true);
    stripStrikethroughFonts(ws);
    expect(ws.getCell("A1").font?.strike).toBe(false);
    expect(ws.getCell("A1").font?.bold).toBe(true);

    const rt = ws.getCell("B2").value as ExcelJS.CellRichTextValue;
    expect(rt.richText[0]!.font?.strike).toBe(false);
    expect(rt.richText[0]!.text).toBe("POMPI");
  });

  it("repairWorkbookBeforeWrite clears strike", () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Заказ");
    ws.getCell("A1").value = "Товар";
    ws.getCell("A1").font = { strike: true };
    repairWorkbookBeforeWrite(wb);
    expect(ws.getCell("A1").font?.strike).toBe(false);
  });

  it("previously struck nakladnoy assets have no strikethrough", async () => {
    const root = resolveBackendAsset("nakladnoy");
    for (const rel of PREVIOUSLY_STRUCK_ASSETS) {
      const file = join(root, rel);
      expect(existsSync(file), `missing ${rel}`).toBe(true);
      const n = await countStrikeInFile(file);
      expect(n, rel).toBe(0);
    }
  }, 60_000);
});
