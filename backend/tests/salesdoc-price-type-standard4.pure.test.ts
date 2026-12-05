import { describe, expect, it } from "vitest";
import {
  classifySalePriceTypeCanonical,
  planStandard4SalePriceTypes,
  STANDARD_SALE_PRICE_NAXT,
  STANDARD_SALE_PRICE_PERECHISLENIYE,
  STANDARD_SALE_PRICE_QARZDORLIK,
  STANDARD_SALE_PRICE_TERMINAL
} from "../scripts/lib/salesdoc-price-type-standard4.pure";

describe("classifySalePriceTypeCanonical", () => {
  it("maps Qarzdorlik / d0_2 / Консигнация_4", () => {
    expect(
      classifySalePriceTypeCanonical({ id: "pt-d0_2", name: "Qarzdorlik 2025", code: "D0_2" })
    ).toBe(STANDARD_SALE_PRICE_QARZDORLIK);
    expect(
      classifySalePriceTypeCanonical({ id: "x", name: "Консигнация_4", code: null })
    ).toBe(STANDARD_SALE_PRICE_QARZDORLIK);
  });

  it("maps Перечисление oilasi", () => {
    expect(
      classifySalePriceTypeCanonical({ id: "a", name: "Pereches", code: "3" })
    ).toBe(STANDARD_SALE_PRICE_PERECHISLENIYE);
    expect(
      classifySalePriceTypeCanonical({ id: "pt-d0_10", name: "Perecheniye", code: "D0_10" })
    ).toBe(STANDARD_SALE_PRICE_PERECHISLENIYE);
  });

  it("maps Naxt / Terminal and drops junk", () => {
    expect(
      classifySalePriceTypeCanonical({ id: "n1", name: "Naxt", code: "1" })
    ).toBe(STANDARD_SALE_PRICE_NAXT);
    expect(
      classifySalePriceTypeCanonical({ id: "t1", name: "Terminal", code: "2" })
    ).toBe(STANDARD_SALE_PRICE_TERMINAL);
    // Kod 1/2 yolg‘iz o‘zi yetarli emas
    expect(classifySalePriceTypeCanonical({ id: "x", name: "Other", code: "1" })).toBeNull();
    expect(
      classifySalePriceTypeCanonical({ id: "pt-d0_8", name: "konsignatsiya_5", code: "D0_8" })
    ).toBeNull();
    expect(
      classifySalePriceTypeCanonical({ id: "pt-d0_4", name: "Закуп", code: "D0_4" })
    ).toBeNull();
    expect(
      classifySalePriceTypeCanonical({ id: "pt-d0_15", name: "Eski qarz", code: "D0_15" })
    ).toBeNull();
  });
});

describe("planStandard4SalePriceTypes", () => {
  const pay = {
    naxtId: "ae09-naxt",
    terminalId: "ae86-term",
    perechisleniyeId: "pm-perechisleniye"
  };

  it("keeps 4 winners and deactivates SD junk + duplicates", () => {
    const plan = planStandard4SalePriceTypes(
      [
        { id: "naxt-uuid", name: "Naxt", kind: "sale", code: "1", payment_method_id: "ae09-naxt" },
        { id: "term-uuid", name: "Terminal", kind: "sale", code: "2", payment_method_id: "ae86-term" },
        {
          id: "pere-uuid",
          name: "Pereches",
          kind: "sale",
          code: "3",
          payment_method_id: "old-pere"
        },
        {
          id: "pt-d0_2",
          name: "Qarzdorlik 2025",
          kind: "sale",
          code: "D0_2",
          payment_method_id: "pm-perechisleniye"
        },
        { id: "pt-d0_17", name: "NAXT", kind: "sale", code: "D0_17", payment_method_id: "ae09-naxt" },
        { id: "pt-d0_3", name: "Terminal", kind: "sale", code: "D0_3", payment_method_id: "ae86-term" },
        {
          id: "pt-d0_8",
          name: "konsignatsiya_5",
          kind: "sale",
          code: "D0_8",
          payment_method_id: "pm-konsignatsiya"
        },
        {
          id: "pt-d0_19",
          name: "Консигнация",
          kind: "sale",
          code: "D0_19",
          payment_method_id: "pm-konsignatsiya"
        },
        {
          id: "purchase-1",
          name: "ostatka qoshish uchun",
          kind: "purchase",
          payment_method_id: "ae09-naxt"
        }
      ],
      pay
    );

    expect(plan.keepIds.sort()).toEqual(
      ["naxt-uuid", "pere-uuid", "pt-d0_2", "term-uuid"].sort()
    );
    expect(plan.deactivateIds.sort()).toEqual(
      ["pt-d0_17", "pt-d0_3", "pt-d0_8", "pt-d0_19"].sort()
    );
    expect(plan.normalize).toContainEqual({
      id: "pere-uuid",
      name: STANDARD_SALE_PRICE_PERECHISLENIYE,
      payment_method_id: "pm-perechisleniye"
    });
  });
});
