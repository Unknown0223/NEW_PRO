import { describe, expect, it } from "vitest";
import { salesDocCashPaymentId } from "../scripts/lib/salesdoc-cash-payment-id.pure";

const HEADER = [
  "prefix",
  "client_trans_id",
  "client_id",
  "summa",
  "trans_type",
  "store_id",
  "agent_id",
  "currency",
  "currency_symbol",
  "cashbox",
  "create_by",
  "date",
  "type",
  "computation",
  "order_id"
];

describe("salesDocCashPaymentId", () => {
  it("Приход musbat summani saqlaydi, trans_type 1 bo‘lsa ham", () => {
    expect(
      salesDocCashPaymentId(HEADER, [
        "f1",
        "g9_18626",
        "x3_1",
        "96000.0000",
        "1",
        "2",
        "d0_10",
        "d0_7",
        "сум",
        "0",
        "d0_77",
        "2026-11-09",
        "Приход",
        "0",
        "d0_1"
      ])
    ).toBe("g9_18626");
  });

  it("manfiy Приход to‘lov emas", () => {
    const row = [
      "f1",
      "a0_18523",
      "x3_1",
      "-576000.0000",
      "1",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "Приход",
      "",
      ""
    ];
    expect(salesDocCashPaymentId(HEADER, row)).toBeNull();
  });
});
