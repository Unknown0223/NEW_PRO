import { describe, expect, it } from "vitest";
import { salesDocCanonicalClientRegion } from "../src/modules/payments/salesdoc-branch-region.pure";
import { lalakuExpandRegionFilterTokens } from "../shared/territory-lalaku-seed";

describe("salesDocCanonicalClientRegion", () => {
  it("maps Qoqon dealer to QOQON SHAXAR (filial = oblast filter)", () => {
    expect(salesDocCanonicalClientRegion("5", "Qoqon")).toBe("QOQON SHAXAR");
    expect(salesDocCanonicalClientRegion(null, "Qoqon")).toBe("QOQON SHAXAR");
  });

  it("maps Andijon / Namangan to viloyat names used in SA", () => {
    expect(salesDocCanonicalClientRegion("1", "Andijon")).toBe("ANDIJON VILOYATI");
    expect(salesDocCanonicalClientRegion("2", "Namangan")).toBe("NAMANGAN VILOYATI");
  });
});

describe("lalakuExpandRegionFilterTokens Qoqon synonyms", () => {
  it("expands QOQON SHAXAR with QOQON / Коканд / Qoqon", () => {
    const tokens = lalakuExpandRegionFilterTokens("QOQON SHAXAR");
    expect(tokens).toEqual(
      expect.arrayContaining(["QOQON SHAXAR", "QOQON", "Коканд", "Qoqon", "Kokand"])
    );
  });

  it("expands Коканд back to QOQON SHAXAR", () => {
    const tokens = lalakuExpandRegionFilterTokens("Коканд");
    expect(tokens).toEqual(expect.arrayContaining(["Коканд", "QOQON SHAXAR", "QOQON"]));
  });
});
