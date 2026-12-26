import { describe, expect, it } from "vitest";
import {
  INVENTORY_DASHBOARD_DATASET_CAP,
  INVENTORY_DASHBOARD_PIVOT_FIELDS,
  mapInventoryDashboardAggRow
} from "../src/modules/reports/inventory-dashboard-report.dataset";

describe("inventory-dashboard dataset pure", () => {
  it("exposes dashboard grain fields and cap", () => {
    expect(INVENTORY_DASHBOARD_DATASET_CAP).toBe(5000);
    const ids = INVENTORY_DASHBOARD_PIVOT_FIELDS.map((f) => f.id);
    expect(ids).toEqual([
      "inventory_type",
      "equipment_kind",
      "agent_name",
      "region",
      "district",
      "city",
      "equipment_count",
      "client_count"
    ]);
    expect(INVENTORY_DASHBOARD_PIVOT_FIELDS.find((f) => f.id === "inventory_type")?.label).toBe(
      "ТИП ИНВЕНТАРЯ"
    );
  });

  it("maps agg row with human names and numeric measures", () => {
    const row = mapInventoryDashboardAggRow({
      inventory_type: "Холодильник",
      equipment_kind: "Витрина",
      agent_name: "Алиев",
      region: "Андижон",
      district: "Асака",
      city: "Асака",
      equipment_count: 3,
      client_count: 2
    });
    expect(row).toEqual({
      inventory_type: "Холодильник",
      equipment_kind: "Витрина",
      agent_name: "Алиев",
      region: "Андижон",
      district: "Асака",
      city: "Асака",
      equipment_count: 3,
      client_count: 2
    });
  });
});
