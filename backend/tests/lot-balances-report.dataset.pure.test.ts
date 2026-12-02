import { describe, expect, it } from "vitest";
import {
  attachStockQty,
  LOT_BALANCES_DATASET_CAP,
  LOT_BALANCES_PIVOT_FIELDS,
  mapLotBalanceRow,
  netLotMoves
} from "../src/modules/reports/lot-balances-report.dataset";

describe("lot-balances dataset pure", () => {
  it("exposes lot grain fields including stock_qty and cap", () => {
    expect(LOT_BALANCES_DATASET_CAP).toBe(5000);
    expect(LOT_BALANCES_PIVOT_FIELDS.map((f) => f.id)).toEqual([
      "warehouse_name",
      "category_name",
      "sku",
      "product_name",
      "batch_no",
      "qty",
      "stock_qty"
    ]);
  });

  it("nets inbound and outbound moves by warehouse×product×batch", () => {
    const netted = netLotMoves([
      { warehouse_id: 1, product_id: 10, batch_no: "A", qty: 5 },
      { warehouse_id: 1, product_id: 10, batch_no: "A", qty: -2 },
      { warehouse_id: 1, product_id: 10, batch_no: "B", qty: 1 },
      { warehouse_id: 2, product_id: 10, batch_no: "A", qty: 3 }
    ]);
    expect(netted).toEqual([
      { warehouse_id: 1, product_id: 10, batch_no: "A", qty: 3 },
      { warehouse_id: 1, product_id: 10, batch_no: "B", qty: 1 },
      { warehouse_id: 2, product_id: 10, batch_no: "A", qty: 3 }
    ]);
  });

  it("attaches product-level stock_qty for warehouse×product cross-check", () => {
    const stock = new Map<string, number>([["1|10", 9]]);
    expect(
      attachStockQty([{ warehouse_id: 1, product_id: 10, batch_no: "A", qty: 3 }], stock)
    ).toEqual([{ warehouse_id: 1, product_id: 10, batch_no: "A", qty: 3, stock_qty: 9 }]);
    expect(
      attachStockQty([{ warehouse_id: 2, product_id: 10, batch_no: "A", qty: 1 }], stock)[0]
        ?.stock_qty
    ).toBe(0);
  });

  it("maps display row with human warehouse/product names and stock_qty", () => {
    expect(
      mapLotBalanceRow({
        warehouse_name: "Основной",
        category_name: "Напитки",
        sku: "SKU-1",
        product_name: "Cola",
        batch_no: "LOT-9",
        qty: 12.5,
        stock_qty: 20
      })
    ).toEqual({
      warehouse_name: "Основной",
      category_name: "Напитки",
      sku: "SKU-1",
      product_name: "Cola",
      batch_no: "LOT-9",
      qty: 12.5,
      stock_qty: 20
    });
  });
});
