import { readFileSync } from "fs";
import { join } from "path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { resolveBackendAsset } from "../src/lib/backend-assets";
import { expeditorLoadingFillFamily } from "../src/modules/orders/warehouse-templates/expeditor-loading-layout-family";
import { primaryDataSheet } from "../src/modules/orders/warehouse-templates/warehouse-template-assets";
import { cellStr } from "../src/modules/orders/warehouse-templates/warehouse-template-fill.helpers";

describe("nakladnoy 701/519 assets", () => {
  it("maps 5.1.9 to list518 like SalesDoc", () => {
    expect(expeditorLoadingFillFamily("ex-5.1.9")).toBe("list518");
    expect(expeditorLoadingFillFamily("ex-5.1.8")).toBe("list518");
    expect(expeditorLoadingFillFamily("ex-5.1.6")).toBe("matrixAgents");
  });

  it("701 template has ЭКСПЕДИТОР / ИТОГО markers for fill", async () => {
    const buf = readFileSync(resolveBackendAsset("nakladnoy", "warehouse", "701-wh-7.0.1.xlsx"));
    expect(buf.subarray(0, 2).toString("utf8")).toBe("PK");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as never);
    const ws = primaryDataSheet(wb);
    let exp = 0;
    let itogo = 0;
    ws.eachRow({ includeEmpty: false }, (row) => {
      const t = cellStr(row.getCell(2).value);
      if (t === "ЭКСПЕДИТОР" || t.startsWith("ЭКСПЕДИТОР")) exp++;
      if (t === "ИТОГО") itogo++;
    });
    expect(exp).toBeGreaterThanOrEqual(2);
    expect(itogo).toBeGreaterThanOrEqual(2);
  });

  it("519 template loads and has list header", async () => {
    const buf = readFileSync(resolveBackendAsset("nakladnoy", "loading", "519-zagruz-5.1.9.xlsx"));
    expect(buf.subarray(0, 2).toString("utf8")).toBe("PK");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as never);
    const ws = wb.worksheets[0]!;
    expect(ws.rowCount).toBeGreaterThan(5);
    const texts: string[] = [];
    for (let r = 1; r <= Math.min(ws.rowCount, 12); r++) {
      for (let c = 1; c <= 6; c++) {
        const t = cellStr(ws.getCell(r, c).value).toLowerCase();
        if (t) texts.push(t);
      }
    }
    const joined = texts.join(" ");
    expect(joined.includes("наимен") || joined.includes("продукт")).toBe(true);
    expect(joined.includes("сумм") || joined.includes("кол")).toBe(true);
  });

  it("assets live under backend asset root", () => {
    expect(
      join(resolveBackendAsset("nakladnoy", "warehouse"), "701-wh-7.0.1.xlsx").endsWith(
        join("nakladnoy", "warehouse", "701-wh-7.0.1.xlsx")
      )
    ).toBe(true);
  });
});
