import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { patchWarehouseXlsxBuffer } from "../src/modules/orders/warehouse-templates/warehouse-template-zip-patch";

describe("warehouse-template-zip-patch outlinePr", () => {
  it("strips outlinePr so Excel can open the workbook", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Заказ");
    ws.getCell("A1").value = "Накладная";
    ws.getCell("B2").value = "Товар";
    const raw = Buffer.from(await wb.xlsx.writeBuffer());

    // ExcelJS ba’zan outlinePr yozmaydi — ataylab qo‘shamiz (1.1.2 korruption).
    const zip = await JSZip.loadAsync(raw);
    let sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    if (!sheet.includes("<sheetPr>")) {
      sheet = sheet.replace(
        "<dimension",
        '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/></sheetPr><dimension'
      );
    } else if (!sheet.includes("outlinePr")) {
      sheet = sheet.replace("<sheetPr>", '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/>');
    }
    zip.file("xl/worksheets/sheet1.xml", sheet);
    const dirty = Buffer.from(
      await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })
    );

    expect(sheet).toMatch(/outlinePr/);
    const patched = await patchWarehouseXlsxBuffer(dirty);
    const outZip = await JSZip.loadAsync(patched);
    const outSheet = await outZip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(outSheet).not.toMatch(/outlinePr/);
    const roundTrip = new ExcelJS.Workbook();
    await roundTrip.xlsx.load(patched);
    expect(roundTrip.worksheets[0]!.getCell("A1").value).toBe("Накладная");
  });
});
