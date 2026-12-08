import { describe, expect, it } from "vitest";
import { isReturnRefundNote, returnRefundNote } from "../src/modules/returns/returns-enhanced.refund-ledger";
import { mapUnionToLedgerRow } from "../src/modules/clients/client-balance-ledger.helpers";
import type { UnionRaw } from "../src/modules/clients/client-balance-ledger.types";
import { Prisma } from "@prisma/client";

describe("return refund ledger", () => {
  it("note helpers", () => {
    expect(returnRefundNote("VR-12")).toBe("Возврат · VR-12");
    expect(isReturnRefundNote("Возврат · VR-12")).toBe(true);
    expect(isReturnRefundNote("Vazvrat: VR-12")).toBe(true);
    expect(isReturnRefundNote("Оплата")).toBe(false);
  });

  it("mapUnionToLedgerRow — refund as Возврат credit", () => {
    const raw: UnionRaw = {
      row_kind: "payment",
      sort_at: new Date("2026-09-11T12:00:00Z"),
      order_id: 161,
      payment_id: 999,
      order_number: null,
      debt_amount: null,
      payment_amount: new Prisma.Decimal(50000),
      payment_type: "balance",
      is_consignment: null,
      agent_name: "Ibroximov",
      expeditor_name: null,
      cash_desk_name: null,
      note: "Возврат · VR-1",
      created_by_login: "admin",
      entry_kind: "refund",
      order_payment_method_ref: null,
      balance_after: null
    };
    const row = mapUnionToLedgerRow(raw);
    expect(row.type_label).toBe("Возврат");
    expect(row.order_kind_label).toBe("Возврат");
    expect(row.payment_amount).toBe("50000");
    expect(row.comment_primary).toBe("Возврат с полки");
  });

  it("mapUnionToLedgerRow — shelf return payment shows linked order doc id", () => {
    const raw: UnionRaw = {
      row_kind: "payment",
      sort_at: new Date("2026-09-08T05:55:00Z"),
      order_id: 98083,
      payment_id: 93791,
      order_number: "u9_17288",
      linked_order_number: "d0_8470",
      debt_amount: null,
      payment_amount: new Prisma.Decimal(5183500),
      payment_type: "debt_2025",
      is_consignment: true,
      agent_name: "Abdullayev Raxmatillo",
      expeditor_name: null,
      cash_desk_name: "Andijon Kassa",
      note: "Возврат с полки",
      created_by_login: null,
      entry_kind: "payment",
      order_payment_method_ref: null,
      balance_after: null
    };
    const row = mapUnionToLedgerRow(raw);
    expect(row.type_label).toBe("Возврат с полки");
    expect(row.order_number).toBe("d0_8470");
  });
});
