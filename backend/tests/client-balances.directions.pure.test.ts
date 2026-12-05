import { describe, expect, it } from "vitest";
import { aggregateBalancesByDirection } from "../src/modules/client-balances/client-balances.directions.pure";

describe("aggregateBalancesByDirection", () => {
  it("merges two clients on one direction into clients_count=2", () => {
    const rows = aggregateBalancesByDirection([
      {
        trade_direction_id: 3,
        direction_name: "Сут",
        balance: "100",
        legacy_debt: "10",
        current_debt: "20",
        payment_amounts: [{ label: "Наличные", amount: "5" }]
      },
      {
        trade_direction_id: 3,
        direction_name: "Сут",
        balance: "50",
        legacy_debt: "0",
        current_debt: "5",
        payment_amounts: [{ label: "Наличные", amount: "2" }]
      }
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.clients_count).toBe(2);
    expect(rows[0]!.trade_direction_id).toBe(3);
    expect(rows[0]!.direction_name).toBe("Сут");
    expect(rows[0]!.balance).toBe("150");
    expect(rows[0]!.legacy_debt).toBe("10");
    expect(rows[0]!.current_debt).toBe("25");
    expect(rows[0]!.payment_amounts.find((p) => p.label === "Наличные")?.amount).toBe("7");
  });
});
