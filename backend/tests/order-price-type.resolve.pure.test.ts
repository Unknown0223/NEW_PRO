import { describe, expect, it } from "vitest";
import {
  isUnsetOrderPriceType,
  resolveEffectiveOrderPriceType,
  saleCatalogPriceTypeKeys
} from "../src/modules/orders/order-price-type.resolve.pure";

describe("order-price-type.resolve", () => {
  it("treats empty and placeholder keys as unset", () => {
    expect(isUnsetOrderPriceType(null)).toBe(true);
    expect(isUnsetOrderPriceType("")).toBe(true);
    expect(isUnsetOrderPriceType("  ")).toBe(true);
    expect(isUnsetOrderPriceType("default")).toBe(true);
    expect(isUnsetOrderPriceType("DEFAULT")).toBe(true);
    expect(isUnsetOrderPriceType("auto")).toBe(true);
    expect(isUnsetOrderPriceType("retail")).toBe(false);
    expect(isUnsetOrderPriceType("1")).toBe(false);
    expect(isUnsetOrderPriceType("Naxt_B")).toBe(false);
  });

  it("keeps a real requested price type", () => {
    expect(
      resolveEffectiveOrderPriceType({
        requested: "wholesale",
        clientPriceType: "retail",
        catalogPriceTypes: ["1", "2"]
      })
    ).toBe("wholesale");
  });

  it("maps mobile placeholder default to client then catalog then retail", () => {
    expect(
      resolveEffectiveOrderPriceType({
        requested: "default",
        clientPriceType: "wholesale",
        catalogPriceTypes: ["retail", "wholesale"]
      })
    ).toBe("wholesale");

    expect(
      resolveEffectiveOrderPriceType({
        requested: "default",
        clientPriceType: null,
        catalogPriceTypes: ["1", "2", "Naxt_B"]
      })
    ).toBe("1");

    expect(
      resolveEffectiveOrderPriceType({
        requested: "default",
        clientPriceType: "",
        catalogPriceTypes: []
      })
    ).toBe("retail");
  });

  it("ignores placeholder client/catalog entries", () => {
    expect(
      resolveEffectiveOrderPriceType({
        requested: null,
        clientPriceType: "default",
        catalogPriceTypes: ["default", "retail"]
      })
    ).toBe("retail");
  });

  it("saleCatalogPriceTypeKeys keeps active sale codes (aksit 1/2/3)", () => {
    expect(
      saleCatalogPriceTypeKeys([
        { kind: "sale", active: true, code: "1", name: "Naxt" },
        { kind: "sale", active: true, code: "2", name: "Terminal" },
        { kind: "sale", active: false, code: "Naxt_B", name: "Naxt_B" },
        { kind: "purchase", active: true, code: null, name: "ostatka" },
        { kind: "sale", active: true, code: "default", name: "default" }
      ])
    ).toEqual(["1", "2"]);
  });

  it("ignores legacy mobile retail when catalog has no retail (aksit)", () => {
    expect(
      resolveEffectiveOrderPriceType({
        requested: "retail",
        clientPriceType: null,
        catalogPriceTypes: ["1", "2", "3"]
      })
    ).toBe("1");
  });

  it("keeps retail when catalog includes it", () => {
    expect(
      resolveEffectiveOrderPriceType({
        requested: "retail",
        clientPriceType: null,
        catalogPriceTypes: ["retail", "wholesale"]
      })
    ).toBe("retail");
  });
});
