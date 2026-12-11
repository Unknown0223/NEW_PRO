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
    agent_cards: [
      {
        agent_id: 11,
        agent_name: "Abdullayev Raxmatillo",
        agent_code: null,
        remaining_on_orders: "0",
        payment_by_type: [{ label: "Наличные", amount: "-100" }],
        ledger_general_debt_total: "100",
        ledger_general_payment_total: "0"
      }
    ],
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

  it("prefers direction_cards over agent_cards when both present", () => {
    // Direction net (-100) ≠ Общий (-50) — ikkala karta ham qoladi.
    const cards = mapBalanceCards(
      baseLedger({
        ledger_net_balance: "-50",
        direction_cards: [
          {
            trade_direction_id: 7,
            direction_name: "Сут",
            remaining_on_orders: "0",
            payment_by_type: [],
            ledger_general_debt_total: "200",
            ledger_general_payment_total: "100"
          }
        ]
      }),
      true
    );
    expect(cards.map((c) => c.title)).toEqual(["Общий", "Сут"]);
    expect(cards[1]!.amount).toBe(-100);
    expect(cards.some((c) => c.title.includes("Abdullayev"))).toBe(false);
  });

  it("keeps POMPI direction card even when net equals Общий", () => {
    const cards = mapBalanceCards(
      baseLedger({
        ledger_net_balance: "-664900",
        account_balance: "-664900",
        direction_cards: [
          {
            trade_direction_id: 1,
            direction_name: "POMPI",
            remaining_on_orders: "0",
            payment_by_type: [{ label: "Наличные", amount: "-664900" }],
            ledger_general_debt_total: "58687500",
            ledger_general_payment_total: "58022600"
          }
        ]
      }),
      true
    );
    expect(cards.map((c) => c.title)).toEqual(["Общий", "POMPI"]);
    expect(cards[1]!.amount).toBe(-664900);
  });

  it("falls back to agent cards when direction_cards is empty", () => {
    const cards = mapBalanceCards(baseLedger({ direction_cards: [] }), true);
    expect(cards.map((c) => c.title)).toEqual(["Общий", "Abdullayev Raxmatillo"]);
  });

  it("falls back to agent cards when only Без направления (unlinked)", () => {
    const cards = mapBalanceCards(
      baseLedger({
        direction_cards: [
          {
            trade_direction_id: null,
            direction_name: "Без направления",
            remaining_on_orders: "0",
            payment_by_type: [{ label: "Наличные", amount: "-50" }],
            ledger_general_debt_total: "50",
            ledger_general_payment_total: "0"
          }
        ]
      }),
      true
    );
    expect(cards.map((c) => c.title)).toEqual(["Общий", "Abdullayev Raxmatillo"]);
    expect(cards.some((c) => c.title === "Без направления")).toBe(false);
  });

  it("keeps linked directions and Без направления together when mixed", () => {
    const cards = mapBalanceCards(
      baseLedger({
        direction_cards: [
          {
            trade_direction_id: 7,
            direction_name: "Сут",
            remaining_on_orders: "0",
            payment_by_type: [{ label: "Наличные", amount: "0" }],
            ledger_general_debt_total: "356000",
            ledger_general_payment_total: "356000"
          },
          {
            trade_direction_id: null,
            direction_name: "Без направления",
            remaining_on_orders: "0",
            payment_by_type: [{ label: "Наличные", amount: "-10" }],
            ledger_general_debt_total: "10",
            ledger_general_payment_total: "0"
          }
        ]
      }),
      true
    );
    expect(cards.map((c) => c.title)).toEqual(["Общий", "Сут", "Без направления"]);
  });

  it("falls back to agents when direction_cards field is missing", () => {
    const { direction_cards: _omit, ...rest } = baseLedger();
    const cards = mapBalanceCards(rest as ClientBalanceLedgerResponse, false);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.title).toBe("Abdullayev Raxmatillo");
  });
});
