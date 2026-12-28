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
        row_key: "p-1",
        txn_id: 1,
        doc_number: "a0_1",
        txn_kind: "client_payment",
        occurred_at: "2026-01-01T00:00:00.000Z",
        amount: 100,
        direction: "in",
        payment_method: "naqd",
        currency: "сум",
        cash_desk: "Andijon Kassa",
        counterparty: "A",
        client_code: "j7_1",
        agent_name: "Agent",
        warehouse_name: "Andijon",
        order_number: "d0_1",
        created_by: "Operator",
        trade_direction: "",
        payment_id: "a0_1",
        filial: "Andijon",
        oblast: "ANDIJON VILOYATI",
        territory: "FV",
        district: "MARXAMAD",
        expeditor_name: "Yetkazuvchi",
        expeditor_code: "PMAND008",
        agent_code: "PMAND005",
        client_legal_name: "",
        city: "",
        client_category: "",
        note: ""
      },
      pmEntries
    );
    expect(row.txn_kind).toBe("Оплата клиента");
    expect(row.direction).toBe("Приход");
    expect(row.payment_method).toBe("Наличка");
    expect(row.payment_id).toBe("a0_1");
    expect(row.filial).toBe("Andijon");
    expect(row.expeditor_code).toBe("PMAND008");
    expect(row.agent_code).toBe("PMAND005");
  });

  it("maps bare numeric payment_method via sort_order for screen/export", () => {
    const row = mapCashTransactionsDisplayRow(
      {
        row_key: "e-2",
        txn_id: 2,
        doc_number: "",
        txn_kind: "expense",
        occurred_at: "2026-01-02T00:00:00.000Z",
        amount: 50,
        direction: "out",
        payment_method: "1",
        currency: "сум",
        cash_desk: "Andijon Kassa",
        counterparty: "B",
        client_code: "",
        agent_name: "",
        warehouse_name: "",
        order_number: "",
        created_by: "",
        trade_direction: "",
        payment_id: "a0_1",
        filial: "Andijon",
        oblast: "ANDIJON VILOYATI",
        territory: "FV",
        district: "MARXAMAD",
        expeditor_name: "Yetkazuvchi",
        expeditor_code: "PMAND008",
        agent_code: "PMAND005",
        client_legal_name: "",
        city: "",
        client_category: "",
        note: ""
      },
      pmEntries
    );
    expect(row.payment_method).toBe("Наличка");
  });

  it("leaves empty payment_method blank (expense rows no longer pass currency)", () => {
    const row = mapCashTransactionsDisplayRow(
      {
        row_key: "e-3",
        txn_id: 3,
        doc_number: "",
        txn_kind: "expense",
        occurred_at: "2026-01-03T00:00:00.000Z",
        amount: 10,
        direction: "out",
        payment_method: "",
        currency: "сум",
        cash_desk: "Andijon Kassa",
        counterparty: "Топливо",
        client_code: "",
        agent_name: "",
        warehouse_name: "",
        order_number: "",
        created_by: "",
        trade_direction: "",
        payment_id: "3",
        filial: "",
        oblast: "",
        territory: "",
        district: "",
        expeditor_name: "",
        expeditor_code: "",
        agent_code: "",
        client_legal_name: "",
        city: "",
        client_category: "",
        note: "UZS · бензин"
      },
      pmEntries
    );
    expect(row.payment_method).toBe("");
    expect(row.note).toContain("UZS");
  });
});
