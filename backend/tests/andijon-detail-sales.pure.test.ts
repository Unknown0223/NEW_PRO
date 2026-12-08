import { describe, expect, it } from "vitest";
import {
  bareSalesDocClientCode,
  mapDetailOrderStatus,
  mapDetailOrderType,
  mapDetailPriceType,
  parseRuMonthParts,
  isConsignmentPriceType,
  paymentMethodRefForPriceType,
  parsePayDate,
  paymentTypeFromExcel,
  excelCell
} from "../scripts/lib/andijon-detail-sales.pure";

describe("andijon-detail-sales.pure", () => {
  it("strips f1- client prefix", () => {
    expect(bareSalesDocClientCode("f1-u3_1312")).toBe("u3_1312");
    expect(bareSalesDocClientCode("v5_973")).toBe("v5_973");
  });

  it("maps order type and status", () => {
    expect(mapDetailOrderType("Возврат с полки")).toBe("return");
    expect(mapDetailOrderType("Заказ")).toBe("order");
    expect(mapDetailOrderStatus("Доставлен")).toBe("delivered");
    expect(mapDetailOrderStatus("Отменён")).toBe("cancelled");
    expect(mapDetailOrderStatus("Новый")).toBe("new");
    expect(mapDetailOrderStatus("Возвраты")).toBe("returned");
  });

  it("maps price types to local keys", () => {
    expect(mapDetailPriceType("NAXT")).toBe("1");
    expect(mapDetailPriceType("Terminal")).toBe("D0_3");
    expect(mapDetailPriceType("Консигнация_4")).toBe("D0_2");
    expect(isConsignmentPriceType("D0_2")).toBe(true);
    expect(isConsignmentPriceType("1")).toBe(false);
  });

  it("parses russian month date parts", () => {
    expect(parseRuMonthParts("2025", "27", "Март")?.toISOString().slice(0, 10)).toBe("2025-03-27");
  });

  it("maps payment method and pay date", () => {
    expect(paymentMethodRefForPriceType("D0_2")).toBe("pm-perechisleniye");
    expect(paymentMethodRefForPriceType("D0_3")).toBe("pm-terminal");
    expect(paymentTypeFromExcel("Qarzdorlik 2025")).toBe("Qarzdorlik 2025");
    expect(excelCell("(blank)")).toBe("");
    expect(parsePayDate("30.11.2026 17:59")?.toISOString()).toContain("2026-11-30");
  });
});
