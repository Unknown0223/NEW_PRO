import { describe, expect, it } from "vitest";
import { mapDirectionRowsAsAgents } from "@/lib/client-balances-direction-rows";

describe("mapDirectionRowsAsAgents", () => {
  it("maps POMPI and Без направления for the agents table renderer", () => {
    const mapped = mapDirectionRowsAsAgents([
      {
        trade_direction_id: 1,
        direction_name: "POMPI",
        clients_count: 16033,
        balance: "-1005940423",
        legacy_debt: "1",
        current_debt: "2",
        payment_amounts: [{ label: "Naxt", amount: "100" }]
      },
      {
        trade_direction_id: null,
        direction_name: "Без направления",
        clients_count: 10,
        balance: "0",
        payment_amounts: []
      }
    ]);
    expect(mapped).toHaveLength(2);
    expect(mapped[0]!.agent_name).toBe("POMPI");
    expect(mapped[0]!.agent_id).toBe(1);
    expect(mapped[1]!.agent_name).toBe("Без направления");
    expect(mapped[1]!.agent_id).toBeNull();
  });
});
