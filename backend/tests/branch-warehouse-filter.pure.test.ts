import { describe, expect, it } from "vitest";
import {
  clientBalancesBranchScope,
  warehouseIdsForBranchFilterKeys
} from "../src/modules/tenant-settings/branch-warehouse-filter.pure";

describe("warehouseIdsForBranchFilterKeys", () => {
  const warehouses = [
    { id: 2, name: "Andijon", code: "001" },
    { id: 4, name: "Qoqon", code: "f5-WH" },
    { id: 3, name: "Namangan", code: "f2-WH" }
  ];

  it("matches warehouse by branch name", () => {
    expect(warehouseIdsForBranchFilterKeys(["Qoqon"], warehouses)).toEqual([4]);
  });

  it("matches warehouse by code alias from expand keys", () => {
    expect(warehouseIdsForBranchFilterKeys(["Qoqon", "004", "f5-WH"], warehouses)).toEqual([4]);
  });

  it("adds warehouse_ids from matching branch catalog rows", () => {
    const branches = [
      { name: "Qoqon", code: "004", active: true, warehouse_ids: [99, 4] },
      { name: "Andijon", code: "001", active: true, warehouse_ids: [2] }
    ];
    expect(warehouseIdsForBranchFilterKeys(["Qoqon"], warehouses, branches).sort()).toEqual([
      4, 99
    ]);
  });

  it("returns empty when no keys match", () => {
    expect(warehouseIdsForBranchFilterKeys(["Buxoro"], warehouses)).toEqual([]);
  });

  it("balances filial scope prefers warehouse over agent.branch", () => {
    expect(clientBalancesBranchScope([3], ["Namangan"])).toEqual({
      kind: "warehouse",
      warehouseIds: [3]
    });
    expect(clientBalancesBranchScope([], ["Namangan"])).toEqual({
      kind: "agent_branch",
      branchKeys: ["Namangan"]
    });
  });
});
