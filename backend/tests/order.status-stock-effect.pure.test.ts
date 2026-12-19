import { describe, expect, it } from "vitest";
import { orderStatusStockEffect } from "../src/modules/orders/domain/order.status-stock-effect";

describe("orderStatusStockEffect", () => {
  it("new → confirmed: consume", () => {
    expect(orderStatusStockEffect("new", "confirmed")).toBe("consume");
  });

  it("confirmed → new: unconsume (stock qayta reserved)", () => {
    expect(orderStatusStockEffect("confirmed", "new")).toBe("unconsume");
  });

  it("new → cancelled: release reserved", () => {
    expect(orderStatusStockEffect("new", "cancelled")).toBe("release");
  });

  it("confirmed → cancelled: restore physical qty", () => {
    expect(orderStatusStockEffect("confirmed", "cancelled")).toBe("restore_qty");
  });

  it("cancelled → new: reserve", () => {
    expect(orderStatusStockEffect("cancelled", "new")).toBe("reserve");
  });

  it("picking → confirmed: stockga tegmaydi", () => {
    expect(orderStatusStockEffect("picking", "confirmed")).toBe("none");
  });
});
