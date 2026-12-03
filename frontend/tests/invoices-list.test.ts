import { describe, expect, it } from "vitest";
import {
  buildInvoiceOrdersQuery,
  INVOICE_ORDER_TYPES,
  invoicePageCount,
  invoiceStatusLabel,
  returnInvoicesQuery
} from "@/lib/invoices-list";

describe("invoiceStatusLabel", () => {
  it("backend status kodlari → ruscha", () => {
    expect(invoiceStatusLabel("picking")).toBe("В ожидании сборки");
    expect(invoiceStatusLabel("delivering")).toBe("Отгружен");
    expect(invoiceStatusLabel("delivered")).toBe("Доставлен");
    expect(invoiceStatusLabel("cancelled")).toBe("Отменен");
    expect(invoiceStatusLabel("new")).toBe("Новый");
    expect(invoiceStatusLabel("confirmed")).toBe("Подтвержден");
  });
  it("noma’lum status — o‘zi qaytadi (yashirilmaydi)", () => {
    expect(invoiceStatusLabel("weird")).toBe("weird");
  });
});

describe("buildInvoiceOrdersQuery", () => {
  const base = {
    status: "all",
    warehouse: "all",
    expeditor: "all",
    search: "",
    dateFrom: "",
    dateTo: "",
    page: 1,
    limit: 50
  };

  it("faqat hujjat turlari (qaytarish turlari «Возвратные накладные»ga tegishli) va page/limit", () => {
    const q = buildInvoiceOrdersQuery(base);
    expect(q.get("order_type")).toBe(INVOICE_ORDER_TYPES);
    expect(INVOICE_ORDER_TYPES.split(",")).not.toContain("return");
    expect(INVOICE_ORDER_TYPES.split(",")).not.toContain("return_by_order");
    expect(q.get("page")).toBe("1");
    expect(q.get("limit")).toBe("50");
    expect(q.has("status")).toBe(false);
    expect(q.has("warehouse_id")).toBe(false);
    expect(q.has("expeditor_id")).toBe(false);
    expect(q.has("search")).toBe(false);
  });

  it("tanlangan filtrlar uzatiladi; qidiruv trim qilinadi", () => {
    const q = buildInvoiceOrdersQuery({
      ...base,
      status: "picking",
      warehouse: "3",
      expeditor: "7",
      search: "  12  ",
      dateFrom: "2026-12-01",
      dateTo: "2026-12-03",
      page: 2
    });
    expect(q.get("status")).toBe("picking");
    expect(q.get("warehouse_id")).toBe("3");
    expect(q.get("expeditor_id")).toBe("7");
    expect(q.get("search")).toBe("12");
    expect(q.get("date_from")).toBe("2026-12-01");
    expect(q.get("date_to")).toBe("2026-12-03");
    expect(q.get("page")).toBe("2");
  });
});

describe("returnInvoicesQuery", () => {
  it("ekspeditor serverga `expeditor_id` sifatida ketadi (FIO bo‘yicha mijoz filtri emas)", () => {
    const q = returnInvoicesQuery({
      warehouse: "2",
      status: "pending",
      expeditor: "9",
      dateFrom: "",
      dateTo: "2026-12-03"
    });
    expect(q.get("expeditor_id")).toBe("9");
    expect(q.get("warehouse_id")).toBe("2");
    expect(q.get("status")).toBe("pending");
    expect(q.get("date_to")).toBe("2026-12-03");
    expect(
      returnInvoicesQuery({
        warehouse: "all",
        status: "all",
        expeditor: "all",
        dateFrom: "",
        dateTo: ""
      }).toString()
    ).toBe("");
  });
});

describe("invoicePageCount", () => {
  it("kamida 1 sahifa; to‘liq bo‘linishda ortiqcha sahifa yo‘q", () => {
    expect(invoicePageCount(0, 50)).toBe(1);
    expect(invoicePageCount(50, 50)).toBe(1);
    expect(invoicePageCount(101, 50)).toBe(3);
    expect(invoicePageCount(10, 0)).toBe(1);
  });
});
