import { describe, expect, it } from "vitest";
import {
  composeBranchWarehouseStaffDimension,
  mergeBranchCodesForScope,
  mergeGeoStaffIds,
  mergeTerritoryTermsForScope,
  mergeCashDeskIdsForScope,
  mergeWarehouseIdsForScope,
  normalizeBranchKey,
  oblastBranchKeysFromTerritoryNames,
  warehouseMatchesBranchKeys
} from "../src/modules/access/access-scope-from-slot";
import {
  resolveStaffVisibilityByDimensions,
  resolveStaffVisibilityByExplicitAndGeo
} from "../src/modules/access/access-staff-scope";

describe("access-scope-from-slot", () => {
  it("Dostup filiallari asosiy — slot kengaytirmasin / siqmasin", () => {
    expect(
      mergeBranchCodesForScope(["Andijon", "Xorazm"], {
        branch_code: "Xorazm",
        branch_codes: ["Buxoro", " Andijon "]
      }).sort()
    ).toEqual(["Andijon", "Xorazm"].sort());
    // Slot faqat Xorazm — Dostupdagi Andijon yo‘qolmasin
    expect(
      mergeBranchCodesForScope(["Andijon", "Xorazm"], {
        branch_code: "Xorazm",
        branch_codes: []
      }).sort()
    ).toEqual(["Andijon", "Xorazm"].sort());
  });

  it("slot-only filial when Dostup bo‘sh", () => {
    expect(
      mergeBranchCodesForScope([], {
        branch_code: "Buxoro",
        branch_codes: ["Farg'ona", " Andijon "]
      }).sort()
    ).toEqual(["Andijon", "Buxoro", "Farg'ona"].sort());
  });

  it("extracts territory path segments", () => {
    const terms = mergeTerritoryTermsForScope(null, {
      territory: "Zona / ANDIJON VILOYATI / ANDIJON",
      territories: ["F / BUXORO / CITY"]
    });
    expect(terms).toContain("ANDIJON");
    expect(terms).toContain("BUXORO");
    // Zona (birinchi segment) geo qidiruvga kirmaydi
    expect(terms.some((t) => t.trim().toLowerCase() === "zona")).toBe(false);
    expect(terms.some((t) => t.trim().toLowerCase() === "f")).toBe(false);
  });

  it("Dostup omborlari asosiy — slot tashqarisini ochmaydi va Dostupni siqmaydi", () => {
    expect(
      mergeWarehouseIdsForScope([1, 2], { warehouse_id: 2, warehouse_ids: [3, 1] }).sort()
    ).toEqual([1, 2]);
    // Slot faqat 2 — Dostupdagi 1 yo‘qolmasin
    expect(mergeWarehouseIdsForScope([1, 2], { warehouse_id: 2, warehouse_ids: [] }).sort()).toEqual([
      1, 2
    ]);
  });

  it("uses Dostup warehouse links when slot empty", () => {
    expect(mergeWarehouseIdsForScope([8], { warehouse_ids: [] })).toEqual([8]);
  });

  it("Dostup kassalari asosiy — slot kengaytirmasin / siqmasin (Nomonjon)", () => {
    // Slot faqat Xorazm(6) — Qoqon(4)+Sidka(5) Dostupdan yo‘qolmasin
    expect(
      mergeCashDeskIdsForScope([4, 5, 6], { cash_desk_id: 6, cash_desk_ids: [6] }).sort()
    ).toEqual([4, 5, 6]);
    // Slotdagi begona kassa ochilmasin
    expect(
      mergeCashDeskIdsForScope([9], { cash_desk_id: 2, cash_desk_ids: [9, 2, 1] })
    ).toEqual([9]);
  });

  it("slot-only cash desks when Dostup bo‘sh", () => {
    expect(mergeCashDeskIdsForScope([], { cash_desk_id: 6, cash_desk_ids: [4] }).sort()).toEqual([
      4, 6
    ]);
  });

  it("merges geo staff ids (union within geo only)", () => {
    expect(mergeGeoStaffIds([1, 2], [2, 3], [4])).toEqual([1, 2, 3, 4]);
  });

  it("composeBranchWarehouseStaffDimension — filial ∪ ombor bitta geo", () => {
    const dim = composeBranchWarehouseStaffDimension({
      branchCodes: ["Xorazm", "004"],
      branchStaffIds: [39, 40, 41, 42],
      warehouseIds: [7, 4],
      warehouseStaffIds: [39, 40, 41, 42, 27, 28, 29, 30]
    });
    expect(dim.bound).toBe(true);
    expect(dim.staffIds.sort((a, b) => a - b)).toEqual([27, 28, 29, 30, 39, 40, 41, 42]);
  });

  it("compose — faqat ombor (filial kodlari bo‘sh)", () => {
    const dim = composeBranchWarehouseStaffDimension({
      branchCodes: [],
      branchStaffIds: [],
      warehouseIds: [4],
      warehouseStaffIds: [27, 30]
    });
    expect(dim).toEqual({ bound: true, staffIds: [27, 30] });
  });

  it("compose — hech narsa biriktirilmagan", () => {
    expect(
      composeBranchWarehouseStaffDimension({
        branchCodes: [],
        branchStaffIds: [],
        warehouseIds: [],
        warehouseStaffIds: []
      })
    ).toEqual({ bound: false, staffIds: [] });
  });

  it("Nomonjon holati: hudud ∩ (filial∪ombor) ∩ hodimlar — Qoqon ham chiqadi", () => {
    const geo = composeBranchWarehouseStaffDimension({
      branchCodes: ["Xorazm", "004"],
      branchStaffIds: [39, 40, 41, 42],
      warehouseIds: [7, 4],
      warehouseStaffIds: [27, 28, 29, 30, 39, 40]
    });
    const visible = resolveStaffVisibilityByDimensions([
      { bound: true, staffIds: [27, 28, 29, 30, 39, 40, 41, 42, 9, 17] },
      geo,
      { bound: true, staffIds: [9, 17, 27, 28, 29, 30, 39, 40, 41, 42] }
    ]);
    expect(visible.sort((a, b) => a - b)).toEqual([27, 28, 29, 30, 39, 40, 41, 42]);
    // Faqat filial (004 mos kelmasa) — Qoqon yo‘qolardi
    const branchOnly = resolveStaffVisibilityByDimensions([
      { bound: true, staffIds: [27, 28, 29, 30, 39, 40, 41, 42, 9, 17] },
      { bound: true, staffIds: [39, 40, 41, 42] },
      { bound: true, staffIds: [9, 17, 27, 28, 29, 30, 39, 40, 41, 42] }
    ]);
    expect(branchOnly.sort((a, b) => a - b)).toEqual([39, 40, 41, 42]);
  });

  it("warehouseMatchesBranchKeys — code va name", () => {
    const keys = new Set([normalizeBranchKey("001"), normalizeBranchKey("Xorazm"), normalizeBranchKey("f5-WH")]);
    expect(warehouseMatchesBranchKeys({ code: "001", name: "Andijon" }, keys)).toBe(true);
    expect(warehouseMatchesBranchKeys({ code: "f5-WH", name: "Qoqon" }, keys)).toBe(true);
    expect(warehouseMatchesBranchKeys({ code: "", name: "Xorazm" }, keys)).toBe(true);
    expect(warehouseMatchesBranchKeys({ code: "004", name: "??" }, keys)).toBe(false);
  });
});

describe("resolveStaffVisibilityByExplicitAndGeo — Dostup qoidalari", () => {
  it("hech narsa — bo‘sh", () => {
    expect(
      resolveStaffVisibilityByExplicitAndGeo({
        explicitStaffIds: [],
        geoStaffIds: [9],
        hasGeoBinding: false
      })
    ).toEqual([]);
  });

  it("faqat territoriya/filial — geo dagi barcha hodimlar", () => {
    expect(
      resolveStaffVisibilityByExplicitAndGeo({
        explicitStaffIds: [],
        geoStaffIds: [20, 21, 22],
        hasGeoBinding: true
      })
    ).toEqual([20, 21, 22]);
  });

  it("faqat belgilangan hodimlar — shu hodimlar", () => {
    expect(
      resolveStaffVisibilityByExplicitAndGeo({
        explicitStaffIds: [10, 11],
        geoStaffIds: [99],
        hasGeoBinding: false
      })
    ).toEqual([10, 11]);
  });

  it("territoriya + hodim — faqat kesishma", () => {
    expect(
      resolveStaffVisibilityByExplicitAndGeo({
        explicitStaffIds: [10, 11, 12],
        geoStaffIds: [11, 99],
        hasGeoBinding: true
      })
    ).toEqual([11]);
  });

  it("territoriya + begona hodim — hech kim (geo tashqarida)", () => {
    expect(
      resolveStaffVisibilityByExplicitAndGeo({
        explicitStaffIds: [10],
        geoStaffIds: [20, 21],
        hasGeoBinding: true
      })
    ).toEqual([]);
  });

  it("territoriya + hodim, geo resolve bo‘sh — explicit saqlanadi", () => {
    expect(
      resolveStaffVisibilityByExplicitAndGeo({
        explicitStaffIds: [10, 11],
        geoStaffIds: [],
        hasGeoBinding: true
      })
    ).toEqual([10, 11]);
  });
});

describe("oblastBranchKeysFromTerritoryNames", () => {
  it("viloyat nomi filial kalitiga aylanadi, tuman emas", () => {
    expect(
      oblastBranchKeysFromTerritoryNames([
        "NAMANGAN VILOYATI",
        "CHORTOQ",
        "NAMANGAN SHAHAR",
        "Farg'ona viloyati"
      ])
    ).toEqual(["fargona", "namangan"]);
  });

  it("faqat tuman — filial kengaytmasi yo‘q", () => {
    expect(oblastBranchKeysFromTerritoryNames(["CHORTOQ", "POP"])).toEqual([]);
  });
});
