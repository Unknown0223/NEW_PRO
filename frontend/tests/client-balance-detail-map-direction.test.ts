import { describe, expect, it } from "vitest";
import { mapBalanceCards } from "@/lib/client-balance-detail/map";
import type { ClientBalanceLedgerResponse } from "@/lib/client-balance-ledger-types";

function baseLedger(
  overrides: Partial<ClientBalanceLedgerResponse> = {}
): ClientBalanceLedgerResponse {
  return {
    client: {
      id: 1,
      name: "Фарангиз",
      phone: null,
      client_code: null,
      territory_label: null,
      agent_id: null
    },
    account_balance: "0",
    ledger_net_balance: "0",
    summary_payment_by_type: [],
    agent_cards: [],
    direction_cards: [
      {
        trade_direction_id: 7,
        direction_name: "Сут",
        remaining_on_orders: "0",
        payment_by_type: [{ label: "Наличные", amount: "0" }],
        ledger_general_debt_total: "356000",
        ledger_general_payment_total: "356000"
      }
    ],
    rows: [],
    total: 0,
    page: 1,
    limit: 50,
    ...overrides
  };
}

describe("mapBalanceCards direction", () => {
  it("maps direction card title Сут with amount 0", () => {
    const cards = mapBalanceCards(baseLedger(), false);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.id).toBe("dir:7");
    expect(cards[0]!.title).toBe("Сут");
    expect(cards[0]!.amount).toBe(0);
  });
});
