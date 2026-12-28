import { describe, expect, it } from "vitest";
import {
  clientAssignedAgentIds,
  filterAgentsForClient
} from "../components/orders/order-create/draft/filter-agents-for-client.pure";

describe("filterAgentsForClient", () => {
  const agents = [{ id: 1 }, { id: 2 }, { id: 3 }];

  it("no client → no filter", () => {
    expect(filterAgentsForClient(agents, null)).toEqual(agents);
    expect(clientAssignedAgentIds(null)).toBeNull();
  });

  it("client with assignments → only those agents", () => {
    expect(
      filterAgentsForClient(agents, {
        agent_id: null,
        agent_assignments: [{ agent_id: 2 }, { agent_id: 3 }]
      })
    ).toEqual([{ id: 2 }, { id: 3 }]);
  });

  it("client without agents → empty list", () => {
    expect(
      filterAgentsForClient(agents, { agent_id: null, agent_assignments: [] })
    ).toEqual([]);
  });
});
