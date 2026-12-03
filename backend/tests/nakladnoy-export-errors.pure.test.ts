import { describe, expect, it } from "vitest";
import { mapNakladnoyExportError } from "../src/modules/orders/orders.route.nakladnoy-errors";

function err(message: string, extra?: Record<string, unknown>): Error {
  return Object.assign(new Error(message), extra);
}

describe("mapNakladnoyExportError", () => {
  it("ORDERS_NOT_FOUND → 400 + missing_ids", () => {
    const r = mapNakladnoyExportError(err("ORDERS_NOT_FOUND", { missing_ids: [3, 4] }), "export");
    expect(r).toMatchObject({
      status: 400,
      code: "OrdersNotFound",
      extras: { missing_ids: [3, 4] }
    });
    expect(mapNakladnoyExportError(err("ORDERS_NOT_FOUND"), "export")?.extras).toEqual({
      missing_ids: []
    });
  });

  it("EMPTY_ORDER_IDS / TOO_MANY_ORDERS → 400", () => {
    expect(mapNakladnoyExportError(err("EMPTY_ORDER_IDS"), "export")).toMatchObject({
      status: 400,
      code: "EmptyOrderIds"
    });
    expect(mapNakladnoyExportError(err("TOO_MANY_ORDERS"), "preview")).toMatchObject({
      status: 400,
      code: "TooManyOrders"
    });
  });

  it("shablon fayli yo‘q → 500 NakladnoyTemplateMissing + ruscha matn (ikkala asset turi)", () => {
    for (const m of [
      "WAREHOUSE_TEMPLATE_ASSET_MISSING:wh-1.1",
      "EXPEDITOR_LOADING_TEMPLATE_ASSET_MISSING:ex-5.1.8"
    ]) {
      const r = mapNakladnoyExportError(err(m), "export");
      expect(r).toMatchObject({ status: 500, code: "NakladnoyTemplateMissing" });
      expect(r?.message).toContain("Шаблон Excel");
    }
  });

  it("noto‘g‘ri kombinatsiya (PDF + expeditor layout) 500 emas, 400", () => {
    expect(
      mapNakladnoyExportError(err("EXPEDITOR_LOADING_LAYOUT_XLSX_ONLY"), "export")
    ).toMatchObject({
      status: 400,
      code: "InvalidExpeditorLoadingLayout"
    });
    expect(
      mapNakladnoyExportError(err("INVALID_EXPEDITOR_LOADING_LAYOUT"), "export")
    ).toMatchObject({
      status: 400,
      code: "InvalidExpeditorLoadingLayout"
    });
    expect(mapNakladnoyExportError(err("WAREHOUSE_LAYOUT_XLSX_ONLY"), "export")).toMatchObject({
      status: 400,
      code: "InvalidWarehouseLayout"
    });
    expect(mapNakladnoyExportError(err("INVALID_NAKLADNOY_TEMPLATE"), "export")).toMatchObject({
      status: 400,
      code: "InvalidNakladnoyTemplate"
    });
  });

  it("preview rejimi: PDF/layout qo‘llanmasa PreviewNotSupported, noto‘g‘ri kirish InvalidNakladnoyPreview", () => {
    expect(mapNakladnoyExportError(err("PREVIEW_PDF_NOT_SUPPORTED"), "preview")).toMatchObject({
      status: 400,
      code: "PreviewNotSupported"
    });
    expect(mapNakladnoyExportError(err("PREVIEW_LAYOUT_NOT_SUPPORTED"), "preview")).toMatchObject({
      code: "PreviewNotSupported"
    });
    expect(
      mapNakladnoyExportError(err("EXPEDITOR_LOADING_LAYOUT_XLSX_ONLY"), "preview")
    ).toMatchObject({
      status: 400,
      code: "InvalidNakladnoyPreview"
    });
  });

  it("noma’lum xato yoki Error bo‘lmagan qiymat → null (route qayta tashlaydi)", () => {
    expect(mapNakladnoyExportError(err("SOMETHING_ELSE"), "export")).toBeNull();
    expect(mapNakladnoyExportError("ORDERS_NOT_FOUND", "export")).toBeNull();
    expect(mapNakladnoyExportError(undefined, "preview")).toBeNull();
  });
});
