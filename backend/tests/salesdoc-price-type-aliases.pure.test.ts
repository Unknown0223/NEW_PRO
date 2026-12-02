import { describe, expect, it } from "vitest";
import {
  matchSalesDocPaymentMethodId,
  resolveSalesDocPaymentTypeLabel,
  resolveSalesDocPriceTypeName,
  resolveSalesDocPriceTypePaymentOverride,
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

  it("maps catalog name Консигнация_4 like Qarzdorlik 2025", () => {
    const o = resolveSalesDocPriceTypePaymentOverride("Консигнация_4");
    expect(o?.paymentMethodId).toBe(SALESDOC_PERECHISLENIYE_PAYMENT_ID);
    expect(o?.isConsignment).toBe(true);
    expect(o?.comment).toBe("Qarzdorlik 2025");
  });

  it("does not override other tips (stay 1:1 path)", () => {
    expect(resolveSalesDocPriceTypePaymentOverride("d0_10")).toBeNull();
    expect(resolveSalesDocPriceTypePaymentOverride("NAXT")).toBeNull();
    expect(resolveSalesDocPriceTypePaymentOverride("")).toBeNull();
    expect(resolveSalesDocPriceTypePaymentOverride(null)).toBeNull();
  });
});

describe("resolveSalesDocPaymentTypeLabel 1:1", () => {
  it("maps Qarzdorlik 2025 only to Перечисление", () => {
    expect(resolveSalesDocPaymentTypeLabel("Qarzdorlik 2025")).toBe("Перечисление");
    expect(resolveSalesDocPaymentTypeLabel("d0_2")).toBe("Перечисление");
    expect(resolveSalesDocPaymentTypeLabel("Консигнация_4")).toBe("Перечисление");
  });

  it("maps SD currencies 1:1 to payment names", () => {
    expect(resolveSalesDocPaymentTypeLabel("Naxt")).toBe("Naxt");
    expect(resolveSalesDocPaymentTypeLabel("NAXT")).toBe("Naxt");
    expect(resolveSalesDocPaymentTypeLabel("Terminal")).toBe("Terminal");
    expect(resolveSalesDocPaymentTypeLabel("Naxt B")).toBe("Naxt_B");
    expect(resolveSalesDocPaymentTypeLabel("Консигнация")).toBe("Консигнация");
    expect(resolveSalesDocPaymentTypeLabel("Консигнация_E")).toBe("Консигнация");
    expect(resolveSalesDocPaymentTypeLabel("Perecheniye")).toBe("Pereches");
  });

  it("does not treat kind Оплата as a payment column", () => {
    expect(resolveSalesDocPaymentTypeLabel("Оплата")).toBeNull();
    expect(resolveSalesDocPaymentTypeLabel("Возврат с полки")).toBeNull();
  });

  it("matches catalog id by canonical name", () => {
    const methods = [
      { id: "ae09", name: "Naxt", active: true },
      { id: "pm-k", name: "Консигнация", active: true }
    ];
    expect(matchSalesDocPaymentMethodId("Naxt", methods)).toBe("ae09");
    expect(matchSalesDocPaymentMethodId("Консигнация", methods)).toBe("pm-k");
    expect(matchSalesDocPaymentMethodId("Missing", methods)).toBeNull();
  });
});
