import { describe, expect, it } from "vitest";
import { scopeAllowsClient, scopeClientIdsFilter } from "../src/modules/linkage/linkage.scope-allow";
import type { LinkageConstraintScope } from "../src/modules/linkage/linkage.types";

function base(partial: Partial<LinkageConstraintScope>): LinkageConstraintScope {
  return {
    selected_client_id: null,
    selected_agent_id: null,
    selected_warehouse_id: null,
    selected_cash_desk_id: null,
    selected_expeditor_user_id: null,
    constrained: true,
    open_routing_masters: false,
    client_ids: [],
    agent_ids: [],
    warehouse_ids: [],
    cash_desk_ids: [],
    expeditor_ids: [],
    product_ids: [],
    product_restricted: false,
    ...partial
  };
}

describe("scopeAllowsClient / scopeClientIdsFilter", () => {
  it("open_routing_masters allows any client and skips id filter", () => {
    const scope = base({
      open_routing_masters: true,
      selected_warehouse_id: 9,
      warehouse_ids: [9],
      client_ids: []
    });
    expect(scopeAllowsClient(scope, 55)).toBe(true);
    expect(scopeClientIdsFilter(scope)).toBeUndefined();
  });

  it("strict constrained empty client_ids rejects", () => {
    const scope = base({ client_ids: [] });
    expect(scopeAllowsClient(scope, 55)).toBe(false);
    expect(scopeClientIdsFilter(scope)).toEqual([]);
  });
});
