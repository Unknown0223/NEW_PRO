import { describe, expect, it } from "vitest";
import { importedSalesDocReturnIsBalanceNeutral } from "../src/modules/clients/imported-sale-return.pure";

describe("importedSalesDocReturnIsBalanceNeutral", () => {
  it("keeps a returned SalesDoc sale out of the client balance", () => {
    expect(importedSalesDocReturnIsBalanceNeutral("return", "d0_6688")).toBe(true);
    expect(importedSalesDocReturnIsBalanceNeutral("return", "d0_6689")).toBe(true);
    expect(importedSalesDocReturnIsBalanceNeutral("return", "f2-d0_6688")).toBe(true);
    expect(importedSalesDocReturnIsBalanceNeutral("return", "f5-d0_1")).toBe(true);
    expect(importedSalesDocReturnIsBalanceNeutral("return", "qq_d0_1")).toBe(true);
    expect(importedSalesDocReturnIsBalanceNeutral("return", "qq_1")).toBe(true);
    expect(importedSalesDocReturnIsBalanceNeutral("return", "nm_d0_1")).toBe(true);
  });

  it("still counts an app return and a normal sale", () => {
    expect(importedSalesDocReturnIsBalanceNeutral("return", "27456")).toBe(false);
    expect(importedSalesDocReturnIsBalanceNeutral("return_by_order", "d0_1")).toBe(false);
    expect(importedSalesDocReturnIsBalanceNeutral("order", "d0_5694")).toBe(false);
  });
});
