import { describe, expect, it } from "vitest";
import {
  planProductIdentityRepair,
  salesDocOwnerProductId,
  type CatalogProductRow,
  type SalesDocProductRow
} from "../scripts/lib/salesdoc-product-identity.pure";

const catalog: CatalogProductRow[] = [
  { id: 146, sku: "G-PT001", name: "POMPI TURSIK №-3", sellCode: null, categoryId: 11 },
  { id: 188, sku: "d0_1", name: "POMPI TURSIK №-3", sellCode: "d0_1", categoryId: 11 },
  { id: 124, sku: "G-CM001", name: "CHIKAKO MINI №-1", sellCode: null, categoryId: 5 },
  { id: 149, sku: "G-PM001", name: "POMPI MINI №-1", sellCode: null, categoryId: 7 },
  { id: 164, sku: "d0_5", name: "POMPI MINI №-1", sellCode: "d0_5", categoryId: 7 },
  { id: 160, sku: "d0_10", name: "HlICCIES№-1", sellCode: "d0_10", categoryId: null }
];

const sd: SalesDocProductRow[] = [
  { id: "d0_1", sku: "G-PT001", name: "POMPI TURSIK №-3", categoryKey: "d0_1" },
  { id: "d0_45", sku: "G-CM001", name: "CHIKAKO MINI №-1", categoryKey: "d0_10" },
  { id: "d0_5", sku: "G-PM001", name: "POMPI MINI №-1", categoryKey: "d0_2" },
  { id: "d0_10", sku: "d0_10", name: "HlICCIES№-1", categoryKey: "d0_2" },
  { id: "d0_18", sku: "d0_18", name: "HIICCIESN%6", categoryKey: "d0_2" }
];

describe("planProductIdentityRepair", () => {
  it("binds Sales Doctor id to the smart SKU and folds the d0 placeholder into it", () => {
    const plan = planProductIdentityRepair(catalog, sd);
    expect(plan.merges).toEqual([
      { fromId: 188, toId: 146, sellCode: "d0_1" },
      { fromId: 164, toId: 149, sellCode: "d0_5" }
    ]);
    expect(plan.links).toEqual([
      { productId: 146, sellCode: "d0_1" },
      { productId: 124, sellCode: "d0_45" },
      { productId: 149, sellCode: "d0_5" }
    ]);
  });

  it("fills a category from the smart-code sibling and creates a missing uncoded product", () => {
    const plan = planProductIdentityRepair(catalog, sd);
    expect(plan.categories).toEqual([{ productId: 160, categoryId: 7 }]);
    expect(plan.creates).toEqual([
      { sku: "d0_18", sellCode: "d0_18", name: "HIICCIESN%6", categoryId: 7 }
    ]);
  });

  it("does not replace a smart code that already points at another Sales Doctor id", () => {
    const plan = planProductIdentityRepair(
      [{ id: 1, sku: "G-PT001", name: "POMPI TURSIK №-3", sellCode: "d0_99", categoryId: 11 }],
      [{ id: "d0_1", sku: "G-PT001", name: "POMPI TURSIK №-3", categoryKey: "d0_1" }]
    );
    expect(plan.links).toEqual([]);
    expect(plan.merges).toEqual([]);
  });
});

describe("salesDocOwnerProductId", () => {
  it("prefers the smart SKU over a d0 placeholder that already holds the Sales Doctor id", () => {
    expect(
      salesDocOwnerProductId(
        [
          { id: 188, sku: "d0_1", sellCode: "d0_1" },
          { id: 146, sku: "G-PT001", sellCode: null }
        ],
        { id: "d0_1", sku: "G-PT001" }
      )
    ).toBe(146);
  });
});
