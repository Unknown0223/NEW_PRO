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

  it("folds unassigned balance into POMPI", () => {
    const cards = buildLedgerDirectionCardsFromParts(
      {
        directions: [
          { trade_direction_id: 1, direction_name: "POMPI" },
          { trade_direction_id: null, direction_name: "Без направления" }
        ],
        debts: [
          { trade_direction_id: 1, amount: "100" },
          { trade_direction_id: null, amount: "27446000" }
        ],
        payments: [
          { trade_direction_id: 1, amount: "1710500" },
          { trade_direction_id: null, amount: "0" }
        ]
      },
      { id: 1, name: "POMPI" }
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]!.trade_direction_id).toBe(1);
    expect(cards[0]!.direction_name).toBe("POMPI");
    expect(cards[0]!.ledger_general_debt_total).toBe("27446100");
    expect(cards[0]!.ledger_general_payment_total).toBe("1710500");
  });

  it("PARFUM ROSE: full order debt (not remaining) matches card_net, not fake prepaid", () => {
    // Real DB: orders 27_602_100, payments 20_956_600 → card_net -6_645_500.
    // Remaining-after-allocation debt 12_218_300 would fake +8_738_300 prepaid.
    const cards = buildLedgerDirectionCardsFromParts(
      {
        directions: [
          { trade_direction_id: 1, direction_name: "POMPI" },
          { trade_direction_id: null, direction_name: "Без направления" }
        ],
        debts: [{ trade_direction_id: 1, amount: "27602100" }],
        payments: [{ trade_direction_id: null, amount: "20956600" }]
      },
      { id: 1, name: "POMPI" }
    );
    expect(cards).toHaveLength(1);
    const debt = Number(cards[0]!.ledger_general_debt_total);
    const pay = Number(cards[0]!.ledger_general_payment_total);
    expect(pay - debt).toBe(-6645500);
    // Soxta «Наличные = net» yo‘q — asosiy summa bilan bir xil qator chalg‘itardi.
    expect(cards[0]!.payment_by_type).toEqual([]);
  });
});
