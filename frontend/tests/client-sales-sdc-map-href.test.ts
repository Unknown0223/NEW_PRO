import { describe, expect, it } from "vitest";
import { buildClientSalesMapHref } from "@/components/reports/client-sales-sdc/build-map-href";

describe("buildClientSalesMapHref", () => {
  it("returns null for empty selection", () => {
    expect(buildClientSalesMapHref([])).toBeNull();
  });

  it("dedupes in first-seen order", () => {
    expect(buildClientSalesMapHref([3, 1, 1])).toBe("/clients/map?ids=3,1");
  });

  it("drops non-positive and non-integer ids", () => {
    expect(buildClientSalesMapHref([0, -2, 1.5, Number.NaN, 7])).toBe("/clients/map?ids=7");
    expect(buildClientSalesMapHref([0, -1])).toBeNull();
  });

  it("caps at 5000 ids", () => {
    const ids = Array.from({ length: 6000 }, (_, i) => i + 1);
    const href = buildClientSalesMapHref(ids)!;
    expect(href.slice("/clients/map?ids=".length).split(",")).toHaveLength(5000);
  });
});
