import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { labelSupervisorPaymentMethods } from "../src/modules/dashboard/dashboard.payment-labels";
import { paymentMethodsFromUnknown } from "../src/modules/tenant-settings/finance-refs";

describe("labelSupervisorPaymentMethods", () => {
  it("shows the catalog name instead of code 001 and merges the same name", () => {
    const entries = paymentMethodsFromUnknown([
      {
        id: "ae09b57d-77ea-466a-b9ea-855eb836cc31",
        name: "Naxt",
        code: "001",
        currency_code: "UZS",
        active: true
      }
    ]);
    const rows = labelSupervisorPaymentMethods(
      [
        { method: "001", s: new Prisma.Decimal("23737500") },
        { method: "ae09b57d-77ea-466a-b9ea-855eb836cc31", s: new Prisma.Decimal("1000") }
      ],
      entries
    );
    expect(rows).toEqual([{ method: "Naxt", sum: "23738500" }]);
  });
});
