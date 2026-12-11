import { describe, expect, it } from "vitest";
import {
  skipWarehouseActorScopeForTransfer,
  WAREHOUSE_TRANSFER_LIST_PERMISSIONS
} from "../src/modules/access/warehouse-transfer-list-scope.pure";
import { mergeDirectoryAllowedIds } from "../src/modules/access/access-directory-scope";
import { validateWarehouseDisjoint } from "../src/modules/stock/warehouse-transfers.shared";

describe("skipWarehouseActorScopeForTransfer", () => {
  it("keeps actor scope when purpose is not transfer", () => {
    expect(
      skipWarehouseActorScopeForTransfer({
        purpose: undefined,
        isAdmin: false,
        rbacOff: false,
        permissionKeys: new Set(WAREHOUSE_TRANSFER_LIST_PERMISSIONS)
      })
    ).toBe(false);
  });

  it("opens catalog for transfer + peremeshchenie.view", () => {
    expect(
      skipWarehouseActorScopeForTransfer({
        purpose: "transfer",
        isAdmin: false,
        rbacOff: false,
        permissionKeys: new Set(["warehouse.peremeshchenie.view"])
      })
    ).toBe(true);
  });

  it("opens catalog for skladchik transfer_list entitlement", () => {
    expect(
      skipWarehouseActorScopeForTransfer({
        purpose: "transfer",
        isAdmin: false,
        rbacOff: false,
        permissionKeys: new Set(),
        skladchikEntitlements: { transfer_list: true }
      })
    ).toBe(true);
  });

  it("stays closed without transfer permission", () => {
    expect(
      skipWarehouseActorScopeForTransfer({
        purpose: "transfer",
        isAdmin: false,
        rbacOff: false,
        permissionKeys: new Set(["warehouse.ostatki.view"]),
        skladchikEntitlements: { stock_balance_list: true }
      })
    ).toBe(false);
  });

  it("mergeDirectoryAllowedIds: null actor → no id filter (all warehouses)", () => {
    expect(mergeDirectoryAllowedIds(null, undefined)).toBeUndefined();
    expect(mergeDirectoryAllowedIds([1, 2], undefined)).toEqual([1, 2]);
  });
});

describe("transfer warehouse disjoint (create validation)", () => {
  it("rejects same source and destination", () => {
    expect(() =>
      validateWarehouseDisjoint({ source_warehouse_id: 5, destination_warehouse_id: 5 })
    ).toThrow("SAME_WAREHOUSE");
  });

  it("allows different warehouses", () => {
    expect(() =>
      validateWarehouseDisjoint({ source_warehouse_id: 5, destination_warehouse_id: 9 })
    ).not.toThrow();
  });
});
