import { describe, expect, it } from "vitest";
import { mergeTerritoryFilterOptions } from "../src/modules/reports/territory-nodes";

describe("mergeTerritoryFilterOptions — has-data only", () => {
  it("filtrda faqat mijozlarda bor shahar/oblast — bo‘sh daraxt shaharlari chiqmasin", () => {
    const refs = {
      territory_nodes: [
        {
          name: "SOUTH-WEST",
          children: [
            {
              name: "XORAZM VILOYATI",
              children: [
                { name: "BERUNIY" },
                { name: "BO'STON" },
                { name: "BOG'OT" },
                { name: "GURLAN" },
                { name: "PITNAK" },
                { name: "QO'SHKO'PIR" },
                { name: "SHOVOT" },
                { name: "TO'RTKO'L" },
                { name: "URGANCH" },
                { name: "URGANCH TUMANI" },
                { name: "XAZORASP" },
                { name: "XIVA" },
                { name: "XONQA" },
                { name: "YANGIARIQ" },
                { name: "YANGIBOZOR" }
              ]
            }
          ]
        },
        {
          name: "FV",
          children: [
            { name: "ANDIJON VILOYATI", children: [{ name: "ASAKA" }] },
            { name: "TOSHKENT VILOYATI", children: [{ name: "Chirchiq" }] }
          ]
        }
      ]
    };
    // Mijozlarda faqat 3 shahar — Toshkent va qolgan Xorazm shaharlari yo‘q
    const rows = [
      { t1: "SOUTH-WEST", t2: "XORAZM VILOYATI", t3: "BERUNIY" },
      { t1: "SOUTH-WEST", t2: "XORAZM VILOYATI", t3: "GURLAN" },
      { t1: "FV", t2: "ANDIJON VILOYATI", t3: "ASAKA" }
    ];
    const opts = mergeTerritoryFilterOptions(refs, rows);
    expect(opts.territory_3.sort((a, b) => a.localeCompare(b, "ru"))).toEqual(
      ["ASAKA", "BERUNIY", "GURLAN"].sort((a, b) => a.localeCompare(b, "ru"))
    );
    expect(opts.territory_3).not.toContain("XIVA");
    expect(opts.territory_3).not.toContain("Chirchiq");
    expect(opts.territory_2).not.toContain("TOSHKENT VILOYATI");
    expect(opts.cities_by_zone_region["SOUTH-WEST|||XORAZM VILOYATI"]).toEqual(
      expect.arrayContaining(["BERUNIY", "GURLAN"])
    );
    expect(opts.cities_by_zone_region["SOUTH-WEST|||XORAZM VILOYATI"]).toHaveLength(2);
  });

  it("mijoz qatori bo‘lmasa — bo‘sh ro‘yxat (settings daraxtini to‘ldirmasin)", () => {
    const refs = {
      territory_nodes: [
        {
          name: "FV",
          children: [{ name: "TOSHKENT VILOYATI", children: [{ name: "Chirchiq" }] }]
        }
      ]
    };
    const opts = mergeTerritoryFilterOptions(refs, []);
    expect(opts.territory_1).toEqual([]);
    expect(opts.territory_2).toEqual([]);
    expect(opts.territory_3).toEqual([]);
  });
});
