import { describe, expect, it } from "vitest";
import {
  collapseOrderPriceTypeToNaxtOrQarzdorlik,
  collapsePaymentMethodRefToStandard3,
  collapsePaymentTypeToStandard3,
  planDeactivateExtraPaymentMethods
} from "../scripts/lib/salesdoc-payment-standard3.pure";

describe("collapsePaymentTypeToStandard3", () => {
  it("keeps Перечисление for Qarzdorlik 2025", () => {
    expect(collapsePaymentTypeToStandard3("Перечисление")).toBe("Перечисление");
    expect(collapsePaymentTypeToStandard3("Qarzdorlik 2025")).toBe("Перечисление");
    expect(collapsePaymentTypeToStandard3("Консигнация_4")).toBe("Перечисление");
  });

  it("collapses extras and Terminal to Naxt", () => {
    expect(collapsePaymentTypeToStandard3("Naxt")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("Naxt_B")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("Naxt B")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("Terminal")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("Pereches")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("Консигнация")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("Наличные")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("001")).toBe("Naxt");
    expect(collapsePaymentTypeToStandard3("002")).toBe("Naxt");
  });

  it("leaves alignment junk alone", () => {
    expect(collapsePaymentTypeToStandard3("Excel выравнивание")).toBeNull();
    expect(collapsePaymentTypeToStandard3("SD расход")).toBeNull();
  });
});

describe("collapsePaymentMethodRefToStandard3", () => {
  const ids = {
    naxtId: "ae09-naxt",
    perechisleniyeId: "pm-perechisleniye",
    collapseToNaxtIds: new Set([
      "ae86-term",
      "d7a3-naxtb",
      "4e4c-pereches",
      "pm-konsignatsiya",
      "001",
      "002",
      "003",
      "004"
    ])
  };

  it("maps extras and terminal ids to Naxt, keeps Перечисление", () => {
    expect(collapsePaymentMethodRefToStandard3("pm-perechisleniye", ids)).toBe(
      "pm-perechisleniye"
    );
    expect(collapsePaymentMethodRefToStandard3("pm-konsignatsiya", ids)).toBe("ae09-naxt");
    expect(collapsePaymentMethodRefToStandard3("ae86-term", ids)).toBe("ae09-naxt");
    expect(collapsePaymentMethodRefToStandard3("002", ids)).toBe("ae09-naxt");
    expect(collapsePaymentMethodRefToStandard3("ae09-naxt", ids)).toBe("ae09-naxt");
  });
});

describe("collapseOrderPriceTypeToNaxtOrQarzdorlik", () => {
  it("keeps only Qarzdorlik 2025 as special price type", () => {
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Qarzdorlik 2025")).toBe("Qarzdorlik 2025");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("d0_2")).toBe("Qarzdorlik 2025");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Консигнация_4")).toBe("Qarzdorlik 2025");
  });

  it("collapses Naxt_B Perecheniye Наличные Консигнация Terminal to Naxt", () => {
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Naxt_B")).toBe("Naxt");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Perecheniye")).toBe("Naxt");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Наличные")).toBe("Naxt");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Консигнация")).toBe("Naxt");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("Terminal")).toBe("Naxt");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("NAXT")).toBe("Naxt");
    expect(collapseOrderPriceTypeToNaxtOrQarzdorlik("")).toBe("Naxt");
  });
});

describe("planDeactivateExtraPaymentMethods", () => {
  it("deactivates Naxt_B Pereches Консигнация only", () => {
    expect(
      planDeactivateExtraPaymentMethods([
        { id: "1", name: "Naxt", active: true },
        { id: "2", name: "Terminal", active: true },
        { id: "3", name: "Перечисление", active: true },
        { id: "4", name: "Naxt_B", active: true },
        { id: "5", name: "Pereches", active: true },
        { id: "6", name: "Консигнация", active: true },
        { id: "7", name: "Наличные", active: false }
      ])
    ).toEqual([
      { id: "4", name: "Naxt_B" },
      { id: "5", name: "Pereches" },
      { id: "6", name: "Консигнация" }
    ]);
  });
});
