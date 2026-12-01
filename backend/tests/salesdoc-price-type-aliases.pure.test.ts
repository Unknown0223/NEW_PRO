import { describe, expect, it } from "vitest";
import {
  resolveSalesDocPriceTypeName,
  SALESDOC_PRICE_TYPE_ALIASES
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";

describe("resolveSalesDocPriceTypeName", () => {
  it("prefers catalog name over alias", () => {
    const known = new Map([["d0_2", "Custom"]]);
    expect(resolveSalesDocPriceTypeName("d0_2", known)).toBe("Custom");
  });

  it("uses Qoqon alias when buyPrices missing", () => {
    expect(resolveSalesDocPriceTypeName("d0_2", new Map())).toBe(
      SALESDOC_PRICE_TYPE_ALIASES.d0_2
    );
    expect(resolveSalesDocPriceTypeName("d0_10", {})).toBe("Perecheniye");
  });

  it("keeps unknown ids as-is", () => {
    expect(resolveSalesDocPriceTypeName("d0_99", new Map())).toBe("d0_99");
  });
});
