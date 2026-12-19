import { describe, expect, it } from "vitest";
import { warehouseIdsForBranchFilterKeys } from "../src/modules/tenant-settings/branch-warehouse-filter.pure";
import {
  branchWarehouseIdsFromBranchCodes,
  territoryRegionKeysFromTerms
} from "../src/modules/access/access-client-scope.resolve";

describe("warehouseIdsForBranchFilterKeys — client access resolve", () => {
  it("filial Andijon → warehouse id qo‘shiladi", () => {
    const ids = warehouseIdsForBranchFilterKeys(
      ["Andijon"],
      [{ id: 2, name: "Andijon", code: "001" }],
      [{ id: "Andijon", name: "Andijon", code: "Andijon", warehouse_ids: [2] }]
    );
    expect(ids).toContain(2);
  });
});

describe("branchWarehouseIdsFromBranchCodes", () => {
  const branches = [
    { id: "Andijon", name: "Andijon", code: "001", active: true, warehouse_ids: [2] },
    { name: "Qoqon", code: "004", active: true, warehouse_ids: [99, 4] }
  ];
  const warehouses = [
    { id: 2, name: "Andijon", code: "001" },
    { id: 4, name: "Qoqon", code: "f5-WH" }
  ];

  it("maps branch_codes through catalog to warehouse ids", () => {
    expect(branchWarehouseIdsFromBranchCodes(["001"], branches, warehouses).sort()).toEqual([2]);
    expect(branchWarehouseIdsFromBranchCodes(["Andijon"], branches, warehouses).sort()).toEqual([2]);
  });
});

describe("territoryRegionKeysFromTerms", () => {
  it("includes raw term and expandRegionFilterSynonyms hits", () => {
    const ref = {
      regions: ["ANDIJON VILOYATI", "TOSHKENT SHAHRI"],
      territory_nodes: []
    };
    const keys = territoryRegionKeysFromTerms(["ANDIJON"], ref);
    expect(keys).toContain("ANDIJON");
    expect(keys.some((k) => k.toUpperCase().includes("ANDIJON"))).toBe(true);
  });

  it("dedupes keys", () => {
    const keys = territoryRegionKeysFromTerms(["Samarqand", "Samarqand"], { regions: ["Samarqand"] });
    expect(keys.filter((k) => k === "Samarqand").length).toBe(1);
  });
});