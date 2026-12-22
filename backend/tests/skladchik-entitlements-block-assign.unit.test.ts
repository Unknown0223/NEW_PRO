import { describe, expect, it } from "vitest";
import {
  normalizeWarehouseStaffEntitlementsRow,
  sanitizeWarehouseStaffEntitlements,
  SKLADCHIK_ENTITLEMENT_KEYS
} from "../src/modules/staff/skladchik-entitlements";
import { SKLADCHIK_ORDER_META_ANY } from "../src/modules/staff/skladchik-access.prehandler";

describe("skladchik warehouse_block_assign entitlement", () => {
  it("is a known key and survives sanitize", () => {
    expect(SKLADCHIK_ENTITLEMENT_KEYS.includes("warehouse_block_assign")).toBe(true);
    const s = sanitizeWarehouseStaffEntitlements({
      warehouse_block_assign: true,
      unknown_key: true
    });
    expect(s).toEqual({ warehouse_block_assign: true });
    const row = normalizeWarehouseStaffEntitlementsRow({ warehouse_block_assign: true });
    expect(row.warehouse_block_assign).toBe(true);
  });

  it("is included in order meta entitlement set", () => {
    expect(SKLADCHIK_ORDER_META_ANY.includes("warehouse_block_assign")).toBe(true);
  });
});
