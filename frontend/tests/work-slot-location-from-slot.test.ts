import { describe, expect, it } from "vitest";
import { workSlotLocationFromSlot } from "../lib/work-slot-location-from-slot";
import type { TerritoryNode } from "../lib/territory-tree";
import type { WorkSlotListItem } from "../lib/work-slots-types";

const xorazmCities = [
  "BERUNIY",
  "BO'STON",
  "BOG'OT",
  "GURLAN",
  "PITNAK",
  "QO'SHKO'PIR",
  "SHOVOT",
  "TO'RTKO'L",
  "URGANCH",
  "URGANCH TUMANI",
  "XAZORASP",
  "XIVA",
  "XONQA",
  "YANGIARIQ",
  "YANGIBOZOR"
];

const joinedCities = xorazmCities.join(", ");

const tree: TerritoryNode[] = [
  {
    id: "sw",
    name: "SOUTH-WEST",
    active: true,
    children: [
      {
        id: "xr",
        name: "XORAZM VILOYATI",
        active: true,
        children: xorazmCities.map((name, i) => ({
          id: `c${i}`,
          name,
          active: true,
          children: []
        }))
      }
    ]
  }
];

function slot(partial: Partial<WorkSlotListItem> = {}): WorkSlotListItem {
  return {
    id: 123,
    slot_code: "O-XORAZM-001",
    label: "Xorazm Operator",
    branch_code: "Xorazm",
    direction_id: 1,
    direction_name: "POMPI",
    slot_type: "operator",
    is_active: true,
    sort_order: 0,
    active_user_id: 83,
    active_user_name: "Nomonjon",
    active_user_territory: "SOUTH-WEST / XORAZM VILOYATI / BERUNIY",
    active_territory_zone: "SOUTH-WEST",
    active_territory_oblast: "XORAZM VILOYATI",
    active_territory_city: joinedCities,
    active_territories: xorazmCities.map((city) => `SOUTH-WEST / XORAZM VILOYATI / ${city}`),
    active_warehouse_id: 7,
    active_warehouse_ids: [7],
    active_warehouse_name: "Xorazm",
    return_warehouse_id: null,
    return_warehouse_name: null,
    active_cash_desk_id: 6,
    active_cash_desk_ids: [6],
    active_cash_desk_names: "Xorazm",
    price_type: null,
    price_types: [],
    entitlements: {},
    consignment: false,
    consignment_limit_amount: null,
    consignment_ignore_previous_months_debt: false,
    consignment_close_day: 25,
    consignment_close_hour: 0,
    consignment_close_minute: 0,
    warehouse_staff_entitlements: {},
    expeditor_assignment_rules: {},
    active_since: null,
    created_at: "2026-12-22T00:00:00.000Z",
    updated_at: "2026-12-22T00:00:00.000Z",
    ...partial
  };
}

describe("workSlotLocationFromSlot", () => {
  it("keeps each saved city and does not treat the joined city summary as a zone", () => {
    expect(joinedCities.length).toBeGreaterThan(128);

    const loc = workSlotLocationFromSlot(slot(), tree);

    expect(loc.territoryZoneList).toEqual(["SOUTH-WEST"]);
    expect(loc.territoryOblastList).toEqual(["XORAZM VILOYATI"]);
    expect(loc.territoryCityList).toEqual([...xorazmCities].sort((a, b) => a.localeCompare(b, "ru")));
    expect(loc.territoryZoneList.join("")).not.toContain(",");
    expect(loc.territoryCityList.some((c) => c.includes(","))).toBe(false);
    expect(loc.territoryZoneList.every((z) => z.length <= 128)).toBe(true);
  });

  it("splits a joined city summary when the slot has no territory rows", () => {
    const loc = workSlotLocationFromSlot(
      slot({
        active_territories: [],
        active_user_territory: null,
        active_territory_zone: "SOUTH-WEST",
        active_territory_oblast: "XORAZM VILOYATI",
        active_territory_city: joinedCities
      }),
      tree
    );

    expect(loc.territoryCityList).toEqual([...xorazmCities].sort((a, b) => a.localeCompare(b, "ru")));
    expect(loc.territoryZoneList).toEqual(["SOUTH-WEST"]);
  });

  it("keeps every city from the joined summary when only the occupant path is present", () => {
    const loc = workSlotLocationFromSlot(
      slot({
        active_territories: [],
        active_user_territory: "SOUTH-WEST / XORAZM VILOYATI / BERUNIY",
        active_territory_zone: "SOUTH-WEST",
        active_territory_oblast: "XORAZM VILOYATI",
        active_territory_city: joinedCities
      }),
      tree
    );

    expect(loc.territoryCityList).toEqual([...xorazmCities].sort((a, b) => a.localeCompare(b, "ru")));
    expect(loc.territoryZoneList).toEqual(["SOUTH-WEST"]);
  });
});
