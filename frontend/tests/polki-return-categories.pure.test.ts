import { describe, expect, it } from "vitest";
import {
  buildPolkiReturnCategories,
  POLKI_UNCATEGORIZED_CATEGORY_ID,
  polkiCategoryIdsForApi,
  polkiRowMatchesSelectedCategory
} from "@/components/orders/order-create/polki-policy/polki-return-categories.pure";

describe("buildPolkiReturnCategories", () => {
  it("returns empty when no rows", () => {
    expect(buildPolkiReturnCategories([], [{ id: 1, name: "A" }])).toEqual([]);
  });

  it("keeps row categories even if agent catalog is empty", () => {
    const chips = buildPolkiReturnCategories(
      [{ category_id: 7 }, { category_id: 7 }, { category_id: 3 }],
      []
    );
    expect(chips.map((c) => c.id).sort((a, b) => a - b)).toEqual([3, 7]);
    expect(chips.every((c) => c.name === "Категория")).toBe(true);
  });

  it("uses catalog names when present and adds Без категории", () => {
    expect(
      buildPolkiReturnCategories(
        [{ category_id: 7 }, { category_id: null }, { category_id: 7 }],
        [{ id: 7, name: "Напитки" }]
      )
    ).toEqual([
      { id: 7, name: "Напитки" },
      { id: POLKI_UNCATEGORIZED_CATEGORY_ID, name: "Без категории" }
    ]);
  });
});

describe("polkiRowMatchesSelectedCategory", () => {
  it("matches uncategorized sentinel", () => {
    expect(
      polkiRowMatchesSelectedCategory({ category_id: null }, POLKI_UNCATEGORIZED_CATEGORY_ID)
    ).toBe(true);
    expect(
      polkiRowMatchesSelectedCategory({ category_id: 5 }, POLKI_UNCATEGORIZED_CATEGORY_ID)
    ).toBe(false);
  });

  it("matches concrete category id", () => {
    expect(polkiRowMatchesSelectedCategory({ category_id: 5 }, 5)).toBe(true);
    expect(polkiRowMatchesSelectedCategory({ category_id: null }, 5)).toBe(false);
  });
});

describe("polkiCategoryIdsForApi", () => {
  it("omits filter when Без категории selected", () => {
    expect(polkiCategoryIdsForApi([7, POLKI_UNCATEGORIZED_CATEGORY_ID])).toBeNull();
  });

  it("sends only positive ids", () => {
    expect(polkiCategoryIdsForApi([7, 3])).toEqual([7, 3]);
    expect(polkiCategoryIdsForApi([])).toBeNull();
  });
});
