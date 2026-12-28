import { describe, expect, it } from "vitest";
import {
  mergeTerritoryLabels,
  territoryIdsMatchingNames
} from "../src/modules/work-slots/work-slots.territory-access-sync";
import { patchWorkSlotBodySchema } from "../src/modules/work-slots/work-slots.schema";

describe("work slot territory access sync", () => {
  it("matches access territory names inside slot paths", () => {
    const ids = territoryIdsMatchingNames(
      [
        { id: 2, name: "ANDIJON VILOYATI" },
        { id: 9, name: "XORAZM VILOYATI" }
      ],
      ["FV / ANDIJON VILOYATI / ANDIJON TUMANI"]
    );
    expect(ids).toEqual([2]);
  });

  it("adds access names that the slot path does not already contain", () => {
    const merged = mergeTerritoryLabels(
      ["SOUTH-WEST / XORAZM VILOYATI / BERUNIY"],
      ["XORAZM VILOYATI", "QOQON SHAXAR"]
    );
    expect(merged).toContain("QOQON SHAXAR");
    expect(merged).not.toContain("XORAZM VILOYATI");
  });

  it("accepts selecting every city on a work slot", () => {
    const cities = Array.from({ length: 221 }, (_, i) => `CITY${i}`);
    const parsed = patchWorkSlotBodySchema.safeParse({
      territory_zones: ["FV"],
      territory_oblasts: ["ANDIJON VILOYATI"],
      territory_cities: cities
    });
    expect(parsed.success).toBe(true);
  });
});
