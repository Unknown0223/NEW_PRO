import { describe, expect, it } from "vitest";
import { mapCashTransactionsDisplayRow } from "../src/modules/reports/cash-transactions-report.labels.pure";
import type { PaymentMethodEntryDto } from "../src/modules/tenant-settings/finance-refs";

const pmEntries: PaymentMethodEntryDto[] = [
  {
    id: "pm-cash",
    name: "Наличка",
    code: "naqd",
    currency_code: "UZS",
    sort_order: 1,
    comment: null,
    color: null,
    active: true,
    sync_with_1c: false
  }
];

describe("mapCashTransactionsDisplayRow", () => {
  it("labels txn_kind, direction and payment_method for screen/export", () => {
    const row = mapCashTransactionsDisplayRow(
      {
        txn_id: 1,
        txn_kind: "client_payment",
        occurred_at: "2026-01-01T00:00:00.000Z",
        amount: 100,
        direction: "in",
        payment_method: "naqd",
        cash_desk_id: 2,
        counterparty: "A",
        note: ""
      },
      pmEntries
    );
    expect(row.txn_kind).toBe("Оплата клиента");
    expect(row.direction).toBe("Приход");
    expect(row.payment_method).toBe("Наличка");
  });

  it("maps bare numeric payment_method via sort_order for screen/export", () => {
    const row = mapCashTransactionsDisplayRow(
      {
        txn_id: 2,
        txn_kind: "expense",
        occurred_at: "2026-01-02T00:00:00.000Z",
        amount: 50,
        direction: "out",
        payment_method: "1",
        cash_desk_id: 2,
        counterparty: "B",
        note: ""
      },
      pmEntries
    );
    expect(row.payment_method).toBe("Наличка");
  });

  it("leaves empty payment_method blank (expense rows no longer pass currency)", () => {
    const row = mapCashTransactionsDisplayRow(
      {
        txn_id: 3,
        txn_kind: "expense",
        occurred_at: "2026-01-03T00:00:00.000Z",
        amount: 10,
        direction: "out",
        payment_method: "",
        cash_desk_id: 2,
        counterparty: "Топливо",
        note: "UZS · бензин"
      },
      pmEntries
    );
    expect(row.payment_method).toBe("");
    expect(row.note).toContain("UZS");
  });
});
