import { describe, expect, it } from "vitest";
import { planCorrectionEdit, planCorrectionWarehouseEdit } from "../src/modules/stock/warehouse-correction.diff.pure";
import { matchRule } from "../src/modules/access/route-permission-guard";

describe("planCorrectionEdit", () => {
  it("o‘zgargan, olib tashlangan va yangi qatorlar uchun qoldiq farqini beradi", () => {
    const plan = planCorrectionEdit(
      [
        { product_id: 143, qty_delta: "3419" },
        { product_id: 144, qty_delta: "3392" }
      ],
      [
        { product_id: 143, qty_delta: "3000" },
        { product_id: 154, qty_delta: "10" }
      ]
    );
    expect(plan.moves).toEqual([
      { product_id: 143, delta: "-419" },
      { product_id: 144, delta: "-3392" },
      { product_id: 154, delta: "10" }
    ]);
  });

  it("bir xil qatorlarda qoldiqni qimirlatmaydi", () => {
    const plan = planCorrectionEdit(
      [{ product_id: 155, qty_delta: "5754" }],
      [{ product_id: 155, qty_delta: "5754.000" }]
    );
    expect(plan.moves).toEqual([]);
  });

  it("bir hujjatda bitta tovar ikki marta bo‘lsa rad etadi", () => {
    expect(() =>
      planCorrectionEdit(
        [],
        [
          { product_id: 143, qty_delta: "1" },
          { product_id: 143, qty_delta: "2" }
        ]
      )
    ).toThrow("DUPLICATE_PRODUCT");
  });
});

describe("planCorrectionWarehouseEdit", () => {
  const previous = [
    { product_id: 143, qty_delta: "3419" },
    { product_id: 144, qty_delta: "3392" }
  ];

  it("ombor almashganda eski qo‘shilgan miqdorni to‘liq qaytaradi va yangi omborga yangi miqdorni yozadi", () => {
    const plan = planCorrectionWarehouseEdit(previous, [
      { product_id: 143, qty_delta: "3000" },
      { product_id: 144, qty_delta: "3392" }
    ], true);
    expect(plan.moves).toEqual([
      { side: "source", product_id: 143, delta: "-3419" },
      { side: "source", product_id: 144, delta: "-3392" },
      { side: "target", product_id: 143, delta: "3000" },
      { side: "target", product_id: 144, delta: "3392" }
    ]);
  });

  it("ombor o‘zgarmasa faqat miqdor farqini shu omborda qoldiradi", () => {
    const plan = planCorrectionWarehouseEdit(previous, [
      { product_id: 143, qty_delta: "3000" },
      { product_id: 144, qty_delta: "3392" }
    ], false);
    expect(plan.moves).toEqual([{ side: "target", product_id: 143, delta: "-419" }]);
  });
});

describe("korrektirovka marshrut ruxsatlari", () => {
  it("tahrir faqat update, tarix esa history kalitini talab qiladi", () => {
    const patch = matchRule("PATCH", "/api/:slug/stock/corrections/:id");
    expect(patch?.anyOf).toEqual(["warehouse.korrektirovka.update"]);
    const history = matchRule("GET", "/api/:slug/stock/corrections/:id/history");
    expect(history?.anyOf).toEqual(["warehouse.korrektirovka.history"]);
    const detail = matchRule("GET", "/api/:slug/stock/corrections/:id");
    expect(detail?.anyOf).toContain("warehouse.korrektirovka.view");
  });
});
