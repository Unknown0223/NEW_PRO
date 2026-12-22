import { describe, expect, it } from "vitest";
import {
  classifySalesDocOrders,
  paymentTimeNeedsSync
} from "../scripts/lib/salesdoc-excel-ledger-reconcile.pure";

describe("salesdoc-excel-ledger-reconcile.pure", () => {
  it("classifies missing sales/returns and phantom delivered", () => {
    const excelCodes = new Set(["d8_20", "a0_675"]);
    const out = classifySalesDocOrders({
      excelCodes,
      sdOrders: [
        {
          orderId: "d0_1",
          number: "d0_1",
          clientId: "d8_20",
          date: "2025-04-01",
          sum: 1000
        },
        {
          orderId: "d0_2",
          number: "d0_2",
          clientId: "d8_20",
          date: "2025-04-02",
          sum: -500
        },
        {
          orderId: "d0_3",
          number: "d0_3",
          clientId: "x_other",
          date: "2025-04-03",
          sum: 999
        }
      ],
      saOrders: [
        {
          id: 1,
          number: "d0_1",
          clientId: 10,
          clientCode: "d8_20",
          status: "delivered",
          orderType: "order",
          totalSum: 1000
        },
        {
          id: 2,
          number: "phantom_1",
          clientId: 11,
          clientCode: "a0_675",
          status: "delivered",
          orderType: "order",
          totalSum: 5000,
          createdAt: "2025-09-22T01:00:00.000Z"
        },
        {
          id: 3,
          number: "beyond_1",
          clientId: 11,
          clientCode: "a0_675",
          status: "delivered",
          orderType: "order",
          totalSum: 7000,
          createdAt: "2026-11-12T01:00:00.000Z"
        }
      ],
      sdCoverageEnd: "2026-10-31"
    });
    expect(out.missingSales.map((o) => o.number)).toEqual([]);
    expect(out.missingReturns.map((o) => o.number)).toEqual(["d0_2"]);
    expect(out.phantomDelivered.map((o) => o.number)).toEqual(["phantom_1"]);
    expect(out.beyondPull.map((o) => o.number)).toEqual(["beyond_1"]);
    expect(out.matchedNumbers).toEqual(["d0_1"]);
  });

  it("detects payment clock drift vs date-only import", () => {
    expect(
      paymentTimeNeedsSync(
        "2025-04-26 10:08:01",
        new Date("2025-04-26T01:00:00.000Z")
      )
    ).toBe(true);
    expect(
      paymentTimeNeedsSync(
        "2025-04-26 10:08:01",
        new Date("2025-04-26T05:08:01.000Z")
      )
    ).toBe(false);
  });
});
