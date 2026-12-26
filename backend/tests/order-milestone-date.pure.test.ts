import { describe, expect, it } from "vitest";
import { deliveryDateExpr, shipmentDateExpr } from "../src/modules/orders/order-milestone-date";

function sqlText(sql: { strings?: string[] }): string {
  return (sql.strings ?? []).join("");
}

describe("order milestone date", () => {
  it("uses only the shipment journal, so an unshipped order stays out", () => {
    const text = sqlText(shipmentDateExpr());
    expect(text).toBe("sl.shipped_at");
  });

  it("falls back to the order date when the delivery journal is empty", () => {
    const text = sqlText(deliveryDateExpr());
    expect(text).toMatch(/delivered_at/);
    expect(text).toMatch(/o\.created_at/);
  });
});
