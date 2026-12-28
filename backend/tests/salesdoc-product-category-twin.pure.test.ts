import { describe, expect, it } from "vitest";
import { planProductCategoryFromNameTwins } from "../scripts/lib/salesdoc-product-category-twin.pure";

describe("planProductCategoryFromNameTwins", () => {
  it("fills d0_ LIVIAL from JN catalog twin (JENSKIY)", () => {
    const plan = planProductCategoryFromNameTwins([
      { id: 155, name: "LIVIAL CLASSIC", categoryId: 8 },
      { id: 168, name: "LIVIAL CLASSIC", categoryId: null },
      { id: 154, name: "LIVIAL NOVA", categoryId: 8 },
      { id: 169, name: "LIVIAL NOVA", categoryId: null },
      { id: 160, name: "HlICCIES№-1", categoryId: null }
    ]);
    expect(plan).toEqual([
      { productId: 168, categoryId: 8, twinProductId: 155 },
      { productId: 169, categoryId: 8, twinProductId: 154 }
    ]);
  });

  it("skips when already categorized or no twin", () => {
    expect(
      planProductCategoryFromNameTwins([
        { id: 1, name: "POMPI", categoryId: 9 },
        { id: 2, name: "Orphan", categoryId: null }
      ])
    ).toEqual([]);
  });
});
