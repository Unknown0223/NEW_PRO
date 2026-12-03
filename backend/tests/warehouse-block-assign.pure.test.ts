import { describe, expect, it } from "vitest";
import {
  resolveNextWarehouseBlockId,
  WAREHOUSE_BLOCK_GATHER_STATUSES
} from "../src/modules/stock/warehouse-block-assign.pure";
import { ORDER_STATUSES } from "../src/modules/orders/order-status";

describe("resolveNextWarehouseBlockId", () => {
  it("explicit patch wins even when matching blocks exist", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: 1,
        warehouseId: 10,
        expeditorUserId: 5,
        warehouseChanged: false,
        expeditorChanged: false,
        hasExplicitBlockPatch: true,
        explicitBlockId: 99,
        matchingBlockIds: [7]
      })
    ).toBe(99);
  });

  it("explicit null clears block", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: 1,
        warehouseId: 10,
        expeditorUserId: 5,
        warehouseChanged: false,
        expeditorChanged: false,
        hasExplicitBlockPatch: true,
        explicitBlockId: null,
        matchingBlockIds: [7]
      })
    ).toBeNull();
  });

  it("auto-picks unique matching block when prev is null", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: null,
        warehouseId: 10,
        expeditorUserId: 5,
        warehouseChanged: false,
        expeditorChanged: false,
        hasExplicitBlockPatch: false,
        explicitBlockId: null,
        matchingBlockIds: [42]
      })
    ).toBe(42);
  });

  it("re-resolves when expeditor changes", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: 1,
        warehouseId: 10,
        expeditorUserId: 8,
        warehouseChanged: false,
        expeditorChanged: true,
        hasExplicitBlockPatch: false,
        explicitBlockId: null,
        matchingBlockIds: [55]
      })
    ).toBe(55);
  });

  it("clears when warehouse changes and no unique match", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: 1,
        warehouseId: 11,
        expeditorUserId: 5,
        warehouseChanged: true,
        expeditorChanged: false,
        hasExplicitBlockPatch: false,
        explicitBlockId: null,
        matchingBlockIds: []
      })
    ).toBeNull();
  });

  it("keeps prev when nothing changed and block already set", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: 3,
        warehouseId: 10,
        expeditorUserId: 5,
        warehouseChanged: false,
        expeditorChanged: false,
        hasExplicitBlockPatch: false,
        explicitBlockId: null,
        matchingBlockIds: [9]
      })
    ).toBe(3);
  });

  it("returns null when multiple matches (ambiguous)", () => {
    expect(
      resolveNextWarehouseBlockId({
        prevBlockId: null,
        warehouseId: 10,
        expeditorUserId: 5,
        warehouseChanged: false,
        expeditorChanged: true,
        hasExplicitBlockPatch: false,
        explicitBlockId: null,
        matchingBlockIds: [1, 2]
      })
    ).toBeNull();
  });
});

describe("WAREHOUSE_BLOCK_GATHER_STATUSES", () => {
  it("only uses real ORDER_STATUSES (no assembled)", () => {
    const allowed = new Set<string>(ORDER_STATUSES);
    for (const s of WAREHOUSE_BLOCK_GATHER_STATUSES) {
      expect(allowed.has(s), s).toBe(true);
    }
    expect((WAREHOUSE_BLOCK_GATHER_STATUSES as readonly string[]).includes("assembled")).toBe(
      false
    );
  });
});
