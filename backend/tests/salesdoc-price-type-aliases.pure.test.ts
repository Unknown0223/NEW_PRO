import { describe, expect, it } from "vitest";
import {
  resolveSalesDocPriceTypeName,
  resolveSalesDocPriceTypePaymentOverride,
  salesDocOrderPaymentFieldsFromPriceType,
  SALESDOC_PERECHISLENIYE_PAYMENT_ID,
  SALESDOC_PRICE_TYPE_ALIASES
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";

describe("resolveSalesDocPriceTypeName", () => {
  it("prefers catalog name over alias", () => {
    const known = new Map([["d0_2", "Custom"]]);
    expect(resolveSalesDocPriceTypeName("d0_2", known)).toBe("Custom");
  });

  it("uses alias when buyPrices missing", () => {
    expect(resolveSalesDocPriceTypeName("d0_2", new Map())).toBe(
      SALESDOC_PRICE_TYPE_ALIASES.d0_2
    );
    expect(resolveSalesDocPriceTypeName("d0_10", {})).toBe("Perecheniye");
  });

  it("keeps unknown ids as-is", () => {
    expect(resolveSalesDocPriceTypeName("d0_99", new Map())).toBe("d0_99");
  });
});

describe("resolveSalesDocPriceTypePaymentOverride", () => {
  it("maps d0_2 Qarzdorlik 2025 to Перечисление + comment (consignment)", () => {
    const o = resolveSalesDocPriceTypePaymentOverride("d0_2");
    expect(o).toEqual({
      priceTypeName: "Qarzdorlik 2025",
      paymentMethodId: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
      paymentMethodName: "Перечисление",
      comment: "Qarzdorlik 2025",
      isConsignment: true
    });
  });

  it("resolves already-renamed tip name the same way", () => {
    const o = resolveSalesDocPriceTypePaymentOverride("Qarzdorlik 2025");
    expect(o?.paymentMethodId).toBe(SALESDOC_PERECHISLENIYE_PAYMENT_ID);
    expect(o?.comment).toBe("Qarzdorlik 2025");
    expect(o?.isConsignment).toBe(true);
  });

  it("does not override other tips (stay Наличные path)", () => {
    expect(resolveSalesDocPriceTypePaymentOverride("d0_10")).toBeNull();
    expect(resolveSalesDocPriceTypePaymentOverride("NAXT")).toBeNull();
    expect(resolveSalesDocPriceTypePaymentOverride("")).toBeNull();
    expect(resolveSalesDocPriceTypePaymentOverride(null)).toBeNull();
  });
});

describe("salesDocOrderPaymentFieldsFromPriceType", () => {
  it("forces Qarzdorlik 2025 onto Перечисление + consignment + comment", () => {
    expect(
      salesDocOrderPaymentFieldsFromPriceType({
        priceTypeId: "d0_2",
        resolvedPriceTypeName: "d0_2",
        fallbackComment: "eski izoh"
      })
    ).toEqual({
      priceType: "Qarzdorlik 2025",
      paymentMethodRef: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
      isConsignment: true,
      comment: "Qarzdorlik 2025"
    });
  });

  it("keeps Наличные for ordinary tips and preserves fallback comment", () => {
    expect(
      salesDocOrderPaymentFieldsFromPriceType({
        priceTypeId: "d0_17",
        resolvedPriceTypeName: "NAXT",
        fallbackComment: "Возврат с полки"
      })
    ).toEqual({
      priceType: "NAXT",
      paymentMethodRef: "pm-naxt",
      isConsignment: false,
      comment: "Возврат с полки"
    });
  });
});
