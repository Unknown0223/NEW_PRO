import { describe, expect, it } from "vitest";
import { parseShelfReturnsQuery } from "../src/modules/reports/shelf-returns-report.service";
import { SHELF_RETURNS_PIVOT_FIELDS } from "../src/modules/reports/shelf-returns-report.dataset";

describe("shelf-returns pivot fields", () => {
  it("pivot fields include line grain metrics", () => {
    const ids = SHELF_RETURNS_PIVOT_FIELDS.map((f) => f.id);
    expect(ids).toContain("client_name");
    expect(ids).toContain("product_name");
    expect(ids).toContain("amount");
    expect(ids).toContain("status_label");
    expect(SHELF_RETURNS_PIVOT_FIELDS.find((f) => f.id === "amount")?.dataType).toBe("number");
  });
});

describe("shelf-returns parseShelfReturnsQuery", () => {
  it("defaults empty filters and paging", () => {
    const f = parseShelfReturnsQuery({});
    expect(f.page).toBe(1);
    expect(f.limit).toBe(50);
    expect(f.date_type).toBe("shipped_date");
  });

  it("parses date range and warehouse filters", () => {
    const f = parseShelfReturnsQuery({
      from: "2026-11-01",
      to: "2026-11-19",
      warehouse_ids: "1,3",
      date_type: "order_date",
      page: "2",
      limit: "100"
    });
    expect(f.from).toBe("2026-11-01");
    expect(f.to).toBe("2026-11-19");
    expect(f.warehouse_ids).toEqual([1, 3]);
    expect(f.date_type).toBe("order_date");
    expect(f.page).toBe(2);
    expect(f.limit).toBe(100);
  });
});