import { describe, expect, it } from "vitest";
import { skipWarehouseActorScopeForTransfer } from "../src/modules/access/warehouse-transfer-list-scope.pure";
import { mergeDirectoryAllowedIds } from "../src/modules/access/access-directory-scope";
import { validateWarehouseDisjoint } from "../src/modules/stock/warehouse-transfers.shared";

describe("skipWarehouseActorScopeForTransfer", () => {
  it("opens full warehouse catalog only for purpose=transfer", () => {
    expect(skipWarehouseActorScopeForTransfer(undefined)).toBe(false);
    expect(skipWarehouseActorScopeForTransfer("")).toBe(false);
    expect(skipWarehouseActorScopeForTransfer("balances")).toBe(false);
    expect(skipWarehouseActorScopeForTransfer("transfer")).toBe(true);
    expect(skipWarehouseActorScopeForTransfer(" transfer ")).toBe(true);
  });

  it("mergeDirectoryAllowedIds: null actor → no id filter", () => {
    expect(mergeDirectoryAllowedIds(null, undefined)).toBeUndefined();
    expect(mergeDirectoryAllowedIds([4, 7], undefined)).toEqual([4, 7]);
  });
});

describe("transfer create warehouse rules", () => {
  it("rejects same source and destination", () => {
    expect(() =>
      validateWarehouseDisjoint({ source_warehouse_id: 4, destination_warehouse_id: 4 })
    ).toThrow("SAME_WAREHOUSE");
  });

  it("allows any two different tenant warehouses", () => {
    expect(() =>
      validateWarehouseDisjoint({ source_warehouse_id: 4, destination_warehouse_id: 7 })
    ).not.toThrow();
  });
});
