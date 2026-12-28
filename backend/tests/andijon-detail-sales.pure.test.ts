import { describe, expect, it } from "vitest";
import {
  bareSalesDocClientCode,
  buildDetailClientCodeMap,
  mapDetailOrderStatus,
  mapDetailOrderType,
  mapDetailPriceType,
  shouldSkipZeroSumDetailOrder,
  parseRuMonthParts,
  isConsignmentPriceType,
  paymentMethodRefForPriceType,
  parsePayDate,
  resolveDetailOrderAt,
  resolveDetailPaymentAt,
  paymentTypeFromExcel,
  excelCell,
  collectDetailClientSeeds
} from "../scripts/lib/andijon-detail-sales.pure";

describe("andijon-detail-sales.pure", () => {
  it("strips f1- client prefix", () => {
    expect(bareSalesDocClientCode("f1-u3_1312")).toBe("u3_1312");
    expect(bareSalesDocClientCode("v5_973")).toBe("v5_973");
  });

  it("prefers unmerged active client over merged duplicate with same code", () => {
    const map = buildDetailClientCodeMap(
      [
        {
          id: 86230,
          client_code: "m8_6456",
          warehouse_id: 3,
          merged_into_client_id: 65671,
          is_active: false
        },
        {
          id: 65671,
          client_code: "m8_6456",
          warehouse_id: 3,
          merged_into_client_id: null,
          is_active: true
        }
      ],
      3
    );
    expect(map.get("m8_6456")).toBe(65671);
  });

  it("maps order type and status", () => {
    expect(mapDetailOrderType("Возврат с полки")).toBe("return");
    expect(mapDetailOrderType("Заказ")).toBe("order");
    expect(mapDetailOrderStatus("Доставлен")).toBe("delivered");
    expect(mapDetailOrderStatus("Отменён")).toBe("cancelled");
    expect(mapDetailOrderStatus("Новый")).toBe("new");
    expect(mapDetailOrderStatus("Возвраты")).toBe("returned");
  });

  it("skips zero-sum SalesDoc orders (SD card hides them)", () => {
    expect(shouldSkipZeroSumDetailOrder({ orderType: "order", totalSum: 0 })).toBe(true);
    expect(shouldSkipZeroSumDetailOrder({ orderType: "order", totalSum: 0.001 })).toBe(true);
    expect(shouldSkipZeroSumDetailOrder({ orderType: "order", totalSum: 1188000 })).toBe(false);
    expect(shouldSkipZeroSumDetailOrder({ orderType: "return", totalSum: 0 })).toBe(false);
  });

  it("maps price types to local keys (Andijon import: savdo → Naxt)", () => {
    expect(mapDetailPriceType("NAXT")).toBe("1");
    expect(mapDetailPriceType("Naxt_B")).toBe("1");
    expect(mapDetailPriceType("Terminal")).toBe("D0_3");
    // SD Консигнация* / Eski qarz — SA da Naxt (D0_2 emas)
    expect(mapDetailPriceType("Консигнация_4")).toBe("1");
    expect(mapDetailPriceType("Консигнация")).toBe("1");
    expect(mapDetailPriceType("Eski qarz")).toBe("1");
    expect(mapDetailPriceType("ruchnoy")).toBe("1");
    expect(isConsignmentPriceType("D0_2")).toBe(true);
    expect(isConsignmentPriceType("1")).toBe(false);
  });

  it("parses russian month date parts", () => {
    expect(parseRuMonthParts("2025", "27", "Март")?.toISOString().slice(0, 10)).toBe("2025-03-27");
  });

  it("resolveDetailOrderAt prefers delivery over application (d0_9222)", () => {
    const at = resolveDetailOrderAt({
      appYear: "2026",
      appDay: "10",
      appMonth: "Ноябрь",
      deliveryYear: "2026",
      deliveryDay: "12",
      deliveryMonth: "Ноябрь"
    });
    expect(at.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })).toMatch(/12\.11\.2026/);
  });

  it("maps payment method and pay date", () => {
    expect(paymentMethodRefForPriceType("D0_2")).toBe("pm-perechisleniye");
    expect(paymentMethodRefForPriceType("1")).toBe("pm-naxt");
    expect(paymentMethodRefForPriceType("D0_3")).toBe("pm-terminal");
    expect(paymentTypeFromExcel("Qarzdorlik 2025")).toBe("Naxt");
    expect(paymentTypeFromExcel("Консигнация")).toBe("Naxt");
    expect(paymentTypeFromExcel("Naxt")).toBe("Naxt");
    expect(excelCell("(blank)")).toBe("");
    expect(parsePayDate("30.11.2026 17:59")?.toISOString()).toContain("2026-11-30");
  });

  it("resolveDetailPaymentAt: paid day + created clock (NASIBA h4/i4)", () => {
    const h4 = resolveDetailPaymentAt("11.11.2026", "09.11.2026 09:45");
    const i4 = resolveDetailPaymentAt("11.11.2026", "11.11.2026 09:30");
    expect(h4?.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })).toMatch(/11\.11\.2026/);
    expect(i4?.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })).toMatch(/11\.11\.2026/);
    // Same day: h4 09:45 after i4 09:30 → desc sort shows h4 then i4 (SD)
    expect(h4!.getTime()).toBeGreaterThan(i4!.getTime());
    const tashkent = (d: Date) =>
      d.toLocaleString("en-GB", {
        timeZone: "Asia/Tashkent",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
    expect(tashkent(h4!)).toMatch(/09:45/);
    expect(tashkent(i4!)).toMatch(/09:30/);
  });
});

describe("andijon-detail-sales-parse returns", () => {
  it("aggregates negative return qty/sum as positive lines", async () => {
    const { aggregateDetailOrders } = await import("../scripts/lib/andijon-detail-sales-parse");
    const orders = aggregateDetailOrders([
      {
        orderNumber: "d0_r1",
        clientCodeRaw: "f1-a1",
        clientBare: "a1",
        clientName: "Test",
        productSellCode: "d0_1",
        agentCode: "PMAND002",
        expeditorName: "",
        orderType: "return",
        status: "delivered",
        priceTypeKey: "D0_2",
        priceTypeRaw: "Консигнация_4",
        payMethodRaw: "Qarzdorlik 2025",
        comment: "",
        createdAt: new Date("2026-09-08T06:00:00+05:00"),
        qty: -3,
        bonusQty: 0,
        sum: -267000,
        dealer: "Andijon",
        address: "",
        region: "ANDIJON",
        inn: "",
        phone: ""
      }
    ]);
    const o = orders.get("d0_r1");
    expect(o?.orderType).toBe("return");
    expect(o?.totalSum).toBe(267000);
    expect(o?.lines).toEqual([
      expect.objectContaining({ qty: 3, sum: 267000, isBonus: false, productSellCode: "d0_1" })
    ]);
  });

  it("collects unique client seeds by bare code", () => {
    const seeds = collectDetailClientSeeds([
      { clientBare: "f1-u7_1314", clientName: "A", agentCode: "PMAND004" },
      { clientBare: "u7_1314", clientName: "A full", agentCode: "PMAND004", address: "X" },
      { clientBare: "v8_1612", clientName: "B", agentCode: "PMAND002" }
    ]);
    expect(seeds).toHaveLength(2);
    expect(seeds.find((s) => s.clientCode === "u7_1314")).toMatchObject({
      name: "A full",
      address: "X",
      agentCode: "PMAND004"
    });
  });
});
