import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { mapPaymentToListRow } from "../src/modules/payments/payment.query.mappers";

function stubPayment(agent: {
  trade_direction: string | null;
  trade_direction_row: { name: string; code?: string | null } | null;
}) {
  return {
    id: 1,
    number: "P-1",
    client_id: 10,
    order_id: null,
    cash_desk_id: null,
    amount: new Prisma.Decimal(1000),
    payment_type: "naqd",
    note: null,
    created_at: new Date("2026-12-20T10:00:00.000Z"),
    paid_at: null,
    received_at: null,
    confirmed_at: null,
    deleted_at: null,
    deleted_by_user_id: null,
    delete_reason_ref: null,
    entry_kind: "payment",
    workflow_status: "confirmed",
    client: {
      name: "Client",
      legal_name: null,
      client_code: null,
      region: null,
      city: null,
      district: null,
      client_balances: [],
      agent: {
        id: 5,
        name: "Agent",
        code: "A1",
        consignment: false,
        ...agent
      }
    },
    ledger_agent: null,
    order: null,
    cash_desk: null,
    expeditor_user: null,
    deleted_by: null,
    edit_grants: [],
    bank_transfer_inbox: []
  };
}

describe("mapPaymentToListRow trade_direction", () => {
  it("prefers catalog name over stored agent code", () => {
    const row = mapPaymentToListRow(
      stubPayment({
        trade_direction: "DIR01",
        trade_direction_row: { name: "Розница", code: "DIR01" }
      }),
      1
    );
    expect(row.trade_direction).toBe("Розница");
  });

  it("falls back to stored value when catalog name is missing", () => {
    const row = mapPaymentToListRow(
      stubPayment({
        trade_direction: "LEGACY",
        trade_direction_row: null
      }),
      1
    );
    expect(row.trade_direction).toBe("LEGACY");
  });
});
