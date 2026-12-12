import { describe, expect, it } from "vitest";
import {
  capExpeditorPaymentAmount,
  cashThenConsignmentRows,
  expeditorVisitClientCardPath,
  expeditorVisitPaymentsPath,
  expeditorVisitReturnsPath,
  filterRowsByClientId,
  noneModeAllocationIds,
  parseOptionalPositiveInt
} from "../src/modules/mobile/expeditor-client-scope.pure";

describe("parseOptionalPositiveInt", () => {
  it("reads a positive client id from query", () => {
    expect(parseOptionalPositiveInt("42")).toBe(42);
    expect(parseOptionalPositiveInt(7)).toBe(7);
  });

  it("treats empty and invalid values as no client filter", () => {
    expect(parseOptionalPositiveInt(undefined)).toBeNull();
    expect(parseOptionalPositiveInt("")).toBeNull();
    expect(parseOptionalPositiveInt("0")).toBeNull();
    expect(parseOptionalPositiveInt("-3")).toBeNull();
  });
});

describe("filterRowsByClientId", () => {
  const rows = [
    { id: 1, client_id: 10 },
    { id: 2, client_id: 11 },
    { id: 3, client_id: 10 }
  ];

  it("keeps only the visit client's returnable orders", () => {
    expect(filterRowsByClientId(rows, 10).map((r) => r.id)).toEqual([1, 3]);
  });

  it("leaves the list unchanged when no client is selected", () => {
    expect(filterRowsByClientId(rows, null)).toEqual(rows);
  });
});

describe("capExpeditorPaymentAmount", () => {
  it("keeps a partial amount that fits the cap", () => {
    expect(capExpeditorPaymentAmount(25000, 80000)).toBe(25000);
  });

  it("rejects zero and amounts over the cap", () => {
    expect(capExpeditorPaymentAmount(0, 80000)).toBe(0);
    expect(capExpeditorPaymentAmount(90000, 80000)).toBe(0);
  });
});

describe("noneModeAllocationIds", () => {
  it("closes cash orders before consignment orders", () => {
    expect(noneModeAllocationIds([3, 1], [8, 2])).toEqual([3, 1, 8, 2]);
  });
});

describe("cashThenConsignmentRows", () => {
  it("lists delivered unpaid cash orders before consignment orders", () => {
    const rows = [
      { order_id: 8, is_consignment: true },
      { order_id: 3, is_consignment: false },
      { order_id: 2, is_consignment: true },
      { order_id: 1, is_consignment: false }
    ];
    expect(cashThenConsignmentRows(rows).map((r) => r.order_id)).toEqual([3, 1, 8, 2]);
  });
});

describe("expeditor visit navigation", () => {
  it("opens the client card from the debtors list", () => {
    expect(expeditorVisitClientCardPath(55)).toBe("/exp-debtor-client/55");
  });

  it("opens payment and return for the started-visit client", () => {
    expect(expeditorVisitPaymentsPath(55)).toBe("/payments?client_id=55");
    expect(expeditorVisitReturnsPath(55)).toBe("/exp-return-by-order?client_id=55");
  });
});
