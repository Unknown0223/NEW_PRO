import { describe, expect, it } from "vitest";
import { planMissingDeliveryLogs } from "../scripts/lib/salesdoc-delivery-logs.pure";

const at = new Date("2025-04-18T01:00:00.000Z");

describe("planMissingDeliveryLogs", () => {
  it("writes ship and delivery stamps for a delivered import that has no journal", () => {
    expect(
      planMissingDeliveryLogs([
        { id: 10, status: "delivered", createdAt: at, hasDelivering: false, hasDelivered: false }
      ])
    ).toEqual([
      { orderId: 10, fromStatus: "new", toStatus: "delivering", at },
      { orderId: 10, fromStatus: "delivering", toStatus: "delivered", at }
    ]);
  });

  it("keeps an existing stamp and still fills the missing one", () => {
    expect(
      planMissingDeliveryLogs([
        { id: 11, status: "returned", createdAt: at, hasDelivering: true, hasDelivered: false }
      ])
    ).toEqual([{ orderId: 11, fromStatus: "delivering", toStatus: "delivered", at }]);
  });

  it("does not invent a journal for a new or cancelled order", () => {
    expect(
      planMissingDeliveryLogs([
        { id: 1, status: "new", createdAt: at, hasDelivering: false, hasDelivered: false },
        { id: 2, status: "cancelled", createdAt: at, hasDelivering: false, hasDelivered: false },
        { id: 3, status: "delivered", createdAt: at, hasDelivering: true, hasDelivered: true }
      ])
    ).toEqual([]);
  });

  it("records only the shipment stamp while the order is still on the road", () => {
    expect(
      planMissingDeliveryLogs([
        { id: 4, status: "shipped", createdAt: at, hasDelivering: false, hasDelivered: false }
      ])
    ).toEqual([{ orderId: 4, fromStatus: "new", toStatus: "delivering", at }]);
  });
});
