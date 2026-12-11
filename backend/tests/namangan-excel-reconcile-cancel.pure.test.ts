import { describe, expect, it } from "vitest";
import {
  countExcelCodesMissingInSa,
  planCancelOrdersNotInSaleLines,
  salesDocNamanganPullReady
} from "../scripts/lib/namangan-excel-reconcile-cancel.pure";

describe("namangan-excel-reconcile-cancel.pure", () => {
  it("does not cancel anything when sale-lines set is empty", () => {
    expect(
      planCancelOrdersNotInSaleLines(
        [
          { id: 1, number: "f2-1" },
          { id: 2, number: "f2-2" }
        ],
        new Set()
      )
    ).toEqual([]);
  });

  it("cancels only delivered numbers missing from sale-lines", () => {
    expect(
      planCancelOrdersNotInSaleLines(
        [
          { id: 1, number: "f2-1" },
          { id: 2, number: "f2-2" },
          { id: 3, number: null }
        ],
        new Set(["f2-1"])
      )
    ).toEqual([2]);
  });

  it("counts excel codes missing in SA set", () => {
    expect(
      countExcelCodesMissingInSa(new Set(["a", "b", "c"]), new Set(["a", "a", "c"]))
    ).toBe(1);
  });

  it("detects namangan pull layout used by loadSalesDoc", () => {
    const files = new Set([
      "/p/02-tovar/products.json",
      "/p/05-buyurtma",
      "/p/06-pul"
    ]);
    const exists = (p: string) => files.has(p);
    expect(salesDocNamanganPullReady("/p", exists)).toBe(true);
    expect(salesDocNamanganPullReady("/p", (p) => p.endsWith("04-savdo"))).toBe(false);
  });
});
