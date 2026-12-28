import { describe, expect, it } from "vitest";
import { cityFilterPickerItems, cityFilterSelectOptions } from "@/lib/city-filter-picker";
import { buildZoneRegionCityCascadeOptions } from "@/lib/territory-client-filters";
import type { TerritoryNode } from "@/lib/territory-tree";

function node(name: string, children: TerritoryNode[] = [], code?: string): TerritoryNode {
  return {
    id: code ?? name,
    name,
    code: code ?? null,
    active: true,
    children
  };
}

const xorazmTree: TerritoryNode[] = [
  node("SOUTH-WEST", [
    node("XORAZM VILOYATI", [
      node("YANGIARIQ", [], "XR_YANGIARIQ"),
      node("YANGIBOZOR", [], "XR_YANGIBOZOR"),
      node("XONQA", [], "XR_XONQA")
    ])
  ])
];

describe("cityFilterPickerItems", () => {
  it("shows the city name and keeps the stored code only in search", () => {
    const items = cityFilterPickerItems(["XR_YANGIARIQ", "XR_XORAZ"], [
      { value: "XR_YANGIARIQ", label: "YANGIARIQ" }
    ]);
    const yangi = items.find((x) => x.id === "XR_YANGIARIQ");
    const xoraz = items.find((x) => x.id === "XR_XORAZ");
    expect(yangi?.title).toBe("YANGIARIQ");
    expect(yangi?.title).not.toContain("XR_");
    expect(yangi?.searchText ?? "").toContain("XR_YANGIARIQ");
    expect(xoraz?.title).toBe("Xoraz");
    expect(xoraz?.searchText ?? "").toContain("XR_XORAZ");
    expect(cityFilterPickerItems(["JZ_UCHTEPA_J"], [{ value: "JZ_UCHTEPA_J", label: "UCHTEPA_J" }])[0]?.title).toBe(
      "Uchtepa J"
    );
  });
});

describe("cityFilterSelectOptions", () => {
  it("maps stored codes to name labels", () => {
    expect(cityFilterSelectOptions(["XR_YANGIBOZOR"])).toEqual([
      { value: "XR_YANGIBOZOR", label: "Yangibozor" }
    ]);
  });
});

describe("city cascade live codes vs tree names", () => {
  it("keeps assigned cities when live values are stored codes", () => {
    const opts = buildZoneRegionCityCascadeOptions(
      {
        cities: ["XR_YANGIARIQ", "XR_YANGIBOZOR", "XR_XONQA"],
        city_options: [
          { value: "XR_YANGIARIQ", label: "YANGIARIQ" },
          { value: "XR_YANGIBOZOR", label: "YANGIBOZOR" },
          { value: "XR_XONQA", label: "XONQA" }
        ]
      },
      {
        zones: ["SOUTH-WEST"],
        regions: ["XORAZM VILOYATI"],
        cities: ["XR_YANGIARIQ", "XR_YANGIBOZOR", "XR_XONQA"],
        districts: [],
        neighborhoods: [],
        branches: []
      },
      xorazmTree,
      { zone: "", region: "", city: "" }
    );

    expect(opts.cities.length).toBeGreaterThan(0);
    const labels = opts.cities.map((c) => c.label);
    expect(labels).toEqual(expect.arrayContaining(["YANGIARIQ", "YANGIBOZOR", "XONQA"]));
    expect(labels.some((l) => l.startsWith("XR_"))).toBe(false);
  });

  it("matches a live stored code to the tree city name via city_options", () => {
    const tree: TerritoryNode[] = [
      node("SOUTH-WEST", [node("BUXORO VILOYATI", [node("BUXORO SHAXAR", [], "BX_SHAXAR")])])
    ];
    const opts = buildZoneRegionCityCascadeOptions(
      { city_options: [{ value: "BX_SHAXAR", label: "BUXORO SHAXAR" }] },
      {
        zones: ["SOUTH-WEST"],
        regions: ["BUXORO VILOYATI"],
        cities: ["BX_SHAXAR"],
        districts: [],
        neighborhoods: [],
        branches: []
      },
      tree,
      { zone: "", region: "", city: "" }
    );
    expect(opts.cities.map((c) => c.label)).toContain("BUXORO SHAXAR");
    expect(opts.cities.filter((c) => c.label === "BUXORO SHAXAR")).toHaveLength(1);
    expect(opts.cities.some((c) => c.label === "BX_SHAXAR")).toBe(false);
  });
});
