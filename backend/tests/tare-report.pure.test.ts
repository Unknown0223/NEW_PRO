import { describe, expect, it } from "vitest";
import {
  filterTareEquipmentRows,
  isTareEquipmentRow,
  parseTareReportQuery,
  tareCatalogNamesFromRefs
} from "../src/modules/reports/tare-report.pure";

describe("tare-report pure", () => {
  it("parses status/agent/page defaults", () => {
    expect(parseTareReportQuery({})).toMatchObject({
      status: "active",
      page: 1,
      limit: 50
    });
    expect(parseTareReportQuery({ status: "removed", agent_id: "12", page: "2" })).toMatchObject({
      status: "removed",
      agent_id: 12,
      page: 2
    });
  });

  it("reads active tare catalog names from refs", () => {
    expect(
      tareCatalogNamesFromRefs({
        equipment_tare_entries: [
          { id: "1", name: "Кега", active: true },
          { id: "2", name: "Ящик", active: false },
          { id: "3", name: "  Паллета  ", active: true }
        ]
      })
    ).toEqual(["Кега", "Паллета"]);
  });

  it("matches catalog names; falls back to тар substring", () => {
    expect(isTareEquipmentRow("Кега", null, ["Кега", "Ящик"])).toBe(true);
    expect(isTareEquipmentRow("Холодильник", "SKU", ["Кега"])).toBe(false);
    expect(isTareEquipmentRow("Тара 20л", null, [])).toBe(true);
    expect(isTareEquipmentRow("Холодильник", null, [])).toBe(false);
  });

  it("filters rows by catalog and optional tare_type", () => {
    const rows = [
      { inventory_type: "Кега", equipment_kind: "K1" },
      { inventory_type: "Холодильник", equipment_kind: null },
      { inventory_type: "Ящик", equipment_kind: "Y1" }
    ];
    expect(filterTareEquipmentRows(rows, ["Кега", "Ящик"]).map((r) => r.inventory_type)).toEqual([
      "Кега",
      "Ящик"
    ]);
    expect(
      filterTareEquipmentRows(rows, ["Кега", "Ящик"], "ящик").map((r) => r.inventory_type)
    ).toEqual(["Ящик"]);
  });
});
