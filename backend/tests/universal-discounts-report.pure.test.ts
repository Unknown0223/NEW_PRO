import { describe, expect, it } from "vitest";
import { parseUniversalDiscountsReportQuery } from "../src/modules/reports/universal-discounts-report.service";
import {
  UNIVERSAL_DISCOUNTS_PIVOT_FIELDS,
  universalDiscountsStatusLabel
} from "../src/modules/reports/universal-discounts-report.dataset";

describe("universal-discounts pivot fields", () => {
  it("pivot fields match design starter ids", () => {
    expect(UNIVERSAL_DISCOUNTS_PIVOT_FIELDS.map((f) => f.id)).toEqual([
      "order_id",
      "order_date",
      "order_number",
      "client_name",
      "agent_name",
      "discount_sum",
      "total_sum",
      "status"
    ]);
    expect(UNIVERSAL_DISCOUNTS_PIVOT_FIELDS.find((f) => f.id === "discount_sum")?.dataType).toBe(
      "number"
    );
  });

  it("status label is Russian name not machine code", () => {
    expect(universalDiscountsStatusLabel("delivered")).toBe("Доставлен");
    expect(universalDiscountsStatusLabel("new")).toBe("Новый");
  });
});

describe("universal-discounts parseUniversalDiscountsReportQuery", () => {
  it("defaults empty filters and paging", () => {
    const f = parseUniversalDiscountsReportQuery({});
    expect(f.page).toBe(1);
    expect(f.limit).toBe(50);
    expect(f.agent_ids).toEqual([]);
  });

  it("parses date range, agents, search", () => {
    const f = parseUniversalDiscountsReportQuery({
      from: "2026-11-01",
      to: "2026-11-19",
      agent_ids: "2,9",
      search: "  acme  ",
      page: "2",
      limit: "100"
    });
    expect(f.from).toBe("2026-11-01");
    expect(f.to).toBe("2026-11-19");
    expect(f.agent_ids).toEqual([2, 9]);
    expect(f.search).toBe("acme");
    expect(f.page).toBe(2);
    expect(f.limit).toBe(100);
  });
});