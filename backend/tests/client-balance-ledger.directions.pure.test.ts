import { describe, expect, it } from "vitest";
import { buildLedgerDirectionCardsFromParts } from "../src/modules/clients/client-balance-ledger.directions.pure";

describe("buildLedgerDirectionCardsFromParts", () => {
  it("merges two agents on one direction into one card with net 0", () => {
    const cards = buildLedgerDirectionCardsFromParts({
      directions: [
        { trade_direction_id: 1, direction_name: "Сут" },
        { trade_direction_id: 1, direction_name: "Сут" }
      ],
      debts: [{ trade_direction_id: 1, amount: "356000" }],
      payments: [{ trade_direction_id: 1, amount: "356000" }]
    });
    expect(cards).toHaveLength(1);
    expect(cards[0]!.trade_direction_id).toBe(1);
    expect(cards[0]!.direction_name).toBe("Сут");
    expect(cards[0]!.ledger_general_debt_total).toBe("356000");
    expect(cards[0]!.ledger_general_payment_total).toBe("356000");
  });

  it("keeps separate cards for different directions", () => {
    const cards = buildLedgerDirectionCardsFromParts({
      directions: [
        { trade_direction_id: 1, direction_name: "Сут" },
        { trade_direction_id: 2, direction_name: "Non" },
        { trade_direction_id: null, direction_name: "Без направления" }
      ],
      debts: [
        { trade_direction_id: 1, amount: "100" },
        { trade_direction_id: 2, amount: "50" }
      ],
      payments: [{ trade_direction_id: null, amount: "10" }]
    });
    expect(new Set(cards.map((c) => c.trade_direction_id))).toEqual(new Set([null, 1, 2]));
    expect(cards.find((c) => c.trade_direction_id === 1)?.ledger_general_debt_total).toBe("100");
    expect(cards.find((c) => c.trade_direction_id === 2)?.ledger_general_debt_total).toBe("50");
    expect(cards.find((c) => c.trade_direction_id === null)?.ledger_general_payment_total).toBe("10");
  });
});
