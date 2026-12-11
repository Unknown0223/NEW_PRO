import { describe, expect, it } from "vitest";
import {
  buildActorPaymentGrantOr,
  type ScopedReportActor
} from "../src/modules/access/access-staff-scope";
import { buildPaymentListWhere } from "../src/modules/payments/payment.query.mappers";

describe("buildActorPaymentGrantOr — dimension AND", () => {
  it("faqat kassa — cash_desk_id", () => {
    const actor: ScopedReportActor = {
      userId: 2,
      role: "cashier",
      bound_agent_ids: [],
      cash_desk_ids: [4]
    };
    expect(buildActorPaymentGrantOr(actor)).toEqual({ cash_desk_id: { in: [4] } });
  });

  it("kassa + to‘lov usuli — AND", () => {
    const actor: ScopedReportActor = {
      userId: 2,
      role: "cashier",
      bound_agent_ids: [],
      cash_desk_ids: [4],
      payment_methods: ["Naxt"]
    };
    expect(buildActorPaymentGrantOr(actor)).toEqual({
      AND: [
        { cash_desk_id: { in: [4] } },
        { payment_type: { in: ["Naxt"] } }
      ]
    });
  });

  it("faqat to‘lov usuli — payment_type", () => {
    const actor: ScopedReportActor = {
      userId: 2,
      role: "cashier",
      bound_agent_ids: [],
      payment_methods: ["Terminal"]
    };
    expect(buildActorPaymentGrantOr(actor)).toEqual({
      payment_type: { in: ["Terminal"] }
    });
  });

  it("kassa + ombor — AND (OR emas)", () => {
    const actor: ScopedReportActor = {
      userId: 5,
      role: "cashier",
      bound_agent_ids: [],
      cash_desk_ids: [4],
      warehouse_ids: [7]
    };
    expect(buildActorPaymentGrantOr(actor)).toEqual({
      AND: [
        { cash_desk_id: { in: [4] } },
        { order: { warehouse_id: { in: [7] } } }
      ]
    });
  });

  it("hech narsa biriktirilmagan — bo‘sh", () => {
    const actor: ScopedReportActor = {
      userId: 2,
      role: "cashier",
      bound_agent_ids: [],
      cash_desk_ids: []
    };
    expect(buildActorPaymentGrantOr(actor)).toEqual({ id: { in: [] } });
  });

  it("operator: agent + kassa — faqat agent (kassa orqali begona agent ochilmasin)", () => {
    const actor: ScopedReportActor = {
      userId: 83,
      role: "operator",
      bound_agent_ids: [39, 40],
      cash_desk_ids: [4],
      warehouse_ids: [7],
      payment_methods: ["Naxt"]
    };
    expect(buildActorPaymentGrantOr(actor)).toEqual({
      client: {
        OR: [
          { agent_id: { in: [39, 40] } },
          { agent_assignments: { some: { agent_id: { in: [39, 40] } } } }
        ]
      }
    });
  });
});

describe("buildPaymentListWhere — actor payment grant", () => {
  it("kassir: kassa + usul ro‘yxatda AND", () => {
    const actor: ScopedReportActor = {
      userId: 2,
      role: "cashier",
      bound_agent_ids: [],
      cash_desk_ids: [4],
      payment_methods: ["Naxt"]
    };
    const where = buildPaymentListWhere(1, { entry_kind: "payment" } as never, actor);
    expect(where).toMatchObject({
      AND: expect.arrayContaining([
        {
          AND: [
            { cash_desk_id: { in: [4] } },
            { payment_type: { in: ["Naxt"] } }
          ]
        }
      ])
    });
  });
});