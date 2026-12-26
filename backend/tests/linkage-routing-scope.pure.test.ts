import { describe, expect, it } from "vitest";
import {
  isReturnStockPurpose,
  routingScopesForIntersect
} from "../src/modules/linkage/linkage.routing-scope";
import { intersectNumberSets } from "../src/modules/linkage/linkage.shared";

describe("isReturnStockPurpose", () => {
  it("recognizes return warehouses case-insensitively", () => {
    expect(isReturnStockPurpose("return")).toBe(true);
    expect(isReturnStockPurpose("Return")).toBe(true);
    expect(isReturnStockPurpose(" sales ")).toBe(false);
    expect(isReturnStockPurpose(null)).toBe(false);
  });
});

describe("routingScopesForIntersect + client intersect", () => {
  it("return warehouse empty client_ids must not wipe client scope", () => {
    const clientScope = {
      client_ids: new Set([10]),
      agent_ids: new Set([1, 2]),
      expeditor_ids: new Set<number>()
    };
    const returnWarehouseScope = {
      client_ids: new Set<number>(),
      agent_ids: new Set<number>(),
      expeditor_ids: new Set<number>(),
      routing_unrestricted: true
    };
    const strict = intersectNumberSets([clientScope.client_ids, returnWarehouseScope.client_ids]);
    expect(strict).toEqual([]);

    const routing = routingScopesForIntersect([clientScope, returnWarehouseScope]);
    expect(intersectNumberSets(routing.map((s) => s.client_ids))).toEqual([10]);
    expect(intersectNumberSets(routing.map((s) => s.agent_ids)).sort((a, b) => a - b)).toEqual([
      1, 2
    ]);
  });

  it("only return warehouse → no routing scopes (callers treat as open masters)", () => {
    const onlyReturn = {
      client_ids: new Set<number>(),
      agent_ids: new Set<number>(),
      expeditor_ids: new Set<number>(),
      routing_unrestricted: true
    };
    expect(routingScopesForIntersect([onlyReturn])).toEqual([]);
  });
});
