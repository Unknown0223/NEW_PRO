import { describe, expect, it } from "vitest";
import { buildPaymentHistoryVersions } from "@/components/payments/payment-history-detail/build-payment-history-versions";
import type { PaymentDetailPayload } from "@/lib/payment-detail-types";

function basePayload(over: Partial<PaymentDetailPayload["payment"]> = {}): PaymentDetailPayload {
  return {
    payment: {
      id: 16478,
      number: "x7_9040",
      client_id: 1,
      client_name: "BOBURAKA",
      client_legal_name: "BOBIRJON",
      client_code: null,
      agent_name: "Vakant",
      expeditor_name: null,
      cash_desk_name: "Qo'qon Kassa",
      payment_type: "debt_2025",
      payment_kind: "payment",
      transfer_channel: null,
      transfer_source: null,
      trade_direction: null,
      amount: "41000",
      client_balance: "-55200",
      paid_at: "2026-07-02T00:00:00.000Z",
      created_at: "2026-10-19T16:52:00.000Z",
      confirmed_at: "2026-10-19T17:00:00.000Z",
      received_at: null,
      deleted_at: null,
      delete_reason_ref: null,
      deleted_by_name: null,
      created_by_name: "Maxamatkulov Muminjon",
      workflow_status: "confirmed",
      order_id: null,
      order_number: null,
      note: null,
      ...over
    } as PaymentDetailPayload["payment"],
    allocations: [],
    allocated_total: "0",
    unallocated: "41000"
  };
}

describe("buildPaymentHistoryVersions", () => {
  it("confirmed payment: create column + confirm column (not merged)", () => {
    const versions = buildPaymentHistoryVersions(basePayload(), (c) => c ?? "—");
    expect(versions).toHaveLength(2);
    expect(versions[0]!.statusKey).toBe("pending_confirmation");
    expect(versions[0]!.client).toBe("BOBURAKA");
    expect(versions[0]!.sum).toContain("41");
    expect(versions[0]!.confirmation).toBe("");
    expect(versions[1]!.statusKey).toBe("confirmed");
    expect(versions[1]!.client).toBe("");
    expect(versions[1]!.confirmation).toContain("Maxamatkulov");
    expect(versions[1]!.updatedBy).toContain("Maxamatkulov");
  });

  it("from 2nd column: unchanged fields blank (e.g. id)", () => {
    const versions = buildPaymentHistoryVersions(basePayload(), (c) => c ?? "—");
    expect(versions[0]!.id).toBe("x7_9040");
    expect(versions[1]!.id).toBe("");
    expect(versions[1]!.sum).toBe("");
    expect(versions[1]!.agent).toBe("");
    expect(versions[1]!.statusKey).toBe("confirmed");
  });

  it("same actor on two changes: both columns keep who-changed", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        created_by_name: "Agent Ali",
        workflow_status: "confirmed",
        confirmed_at: "2026-10-19T17:00:00.000Z"
      }),
      (c) => c ?? "—",
      {
        events: [
          {
            action: "payment.update",
            actor_name: "Hodim Same",
            created_at: "2026-10-19T18:00:00.000Z",
            detail: { patch: { note: "edit-1" } }
          },
          {
            action: "payment.update",
            actor_name: "Hodim Same",
            created_at: "2026-10-19T19:00:00.000Z",
            detail: { patch: { note: "edit-2" } }
          }
        ]
      }
    );
    const updateCols = versions.filter((v) => v.comment === "edit-1" || v.comment === "edit-2");
    expect(updateCols).toHaveLength(2);
    expect(updateCols[0]!.updatedBy).toBe("Hodim Same");
    expect(updateCols[1]!.updatedBy).toBe("Hodim Same");
  });

  it("audit confirm actor preferred over creator; reject event mapped", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        created_by_name: "Agent Ali",
        workflow_status: "rejected",
        confirmed_at: null,
        deleted_by_name: null
      }),
      (c) => c ?? "—",
      {
        events: [
          {
            action: "payment.confirm_pending",
            actor_name: "Kassir Bob",
            created_at: "2026-10-19T17:00:00.000Z"
          },
          {
            action: "payment.reject_pending",
            actor_name: "Kassir Bob",
            created_at: "2026-10-19T18:00:00.000Z"
          }
        ]
      }
    );
    const confirm = versions.find((v) => v.statusKey === "confirmed");
    const reject = versions.find((v) => v.statusKey === "rejected");
    expect(confirm?.confirmation).toBe("Kassir Bob");
    expect(confirm?.updatedBy).toBe("Kassir Bob");
    expect(reject?.updatedBy).toBe("Kassir Bob");
  });

  it("createdBy is operator only — never agent fallback", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        created_by_name: null,
        agent_name: "Sagriddinova Aziza",
        workflow_status: "pending_confirmation",
        confirmed_at: null
      }),
      (c) => c ?? "—"
    );
    expect(versions[0]!.createdBy).toBe("");
    expect(versions[0]!.agent).toBe("Sagriddinova Aziza");
  });

  it("operator creator stays in Кто создал; agent stays in Агент", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        created_by_name: "Operator Dilshod",
        agent_name: "Agent Aziza",
        workflow_status: "confirmed"
      }),
      (c) => c ?? "—"
    );
    expect(versions[0]!.createdBy).toBe("Operator Dilshod");
    expect(versions[0]!.agent).toBe("Agent Aziza");
    expect(versions[1]!.updatedBy).toBe("Operator Dilshod");
    expect(versions[1]!.createdBy).toBe("");
  });

  it("Кто создал never equals agent when operator created", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        created_by_name: "Kassir Nodira",
        agent_name: "Agent Aziza",
        workflow_status: "pending_confirmation",
        confirmed_at: null
      }),
      (c) => c ?? "—"
    );
    expect(versions[0]!.createdBy).toBe("Kassir Nodira");
    expect(versions[0]!.createdBy).not.toBe(versions[0]!.agent);
  });

  it("pending-only payment: single full column", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        workflow_status: "pending_confirmation",
        confirmed_at: null
      }),
      (c) => c ?? "—"
    );
    expect(versions).toHaveLength(1);
    expect(versions[0]!.statusKey).toBe("pending_confirmation");
    expect(versions[0]!.client).toBe("BOBURAKA");
  });

  it("confirmed without confirmed_at: still two columns (pending + confirmed)", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        workflow_status: "confirmed",
        confirmed_at: null
      }),
      (c) => c ?? "—"
    );
    expect(versions).toHaveLength(2);
    expect(versions[0]!.statusKey).toBe("pending_confirmation");
    expect(versions[1]!.statusKey).toBe("confirmed");
  });

  it("voided payment adds archive column", () => {
    const versions = buildPaymentHistoryVersions(
      basePayload({
        deleted_at: "2026-10-20T10:00:00.000Z",
        deleted_by_name: "Admin",
        delete_reason_ref: "ошибка",
        workflow_status: "deleted"
      }),
      (c) => c ?? "—"
    );
    expect(versions.length).toBeGreaterThanOrEqual(2);
    const last = versions[versions.length - 1]!;
    expect(last.statusKey).toBe("deleted");
    expect(last.updatedBy).toBe("Admin");
    expect(last.comment).toContain("ошибка");
  });
});
