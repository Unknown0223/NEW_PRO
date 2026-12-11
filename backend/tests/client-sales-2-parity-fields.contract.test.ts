import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: Array<{ strings: readonly string[]; values: unknown[] }> = [];
let listRow: Record<string, unknown> = {};

vi.mock("../src/config/database", () => ({
  prisma: {
    $queryRaw: vi.fn(async (strings: readonly string[], ...values: unknown[]) => {
      calls.push({ strings, values });
      if (calls.length === 1) return [listRow];
      if (calls.length === 2) {
        return [
          {
            total: 1n,
            amount_total: new Prisma.Decimal(0),
            qty_total: new Prisma.Decimal(0),
            volume_total: new Prisma.Decimal(0)
          }
        ];
      }
      return [];
    })
  }
}));

import { getClientSales2Report } from "../src/modules/reports/client-sales-2.report";
import { parseClientSales2Query } from "../src/modules/reports/client-sales-2.parse";
import { mapClientSalesListIdentity } from "../src/modules/reports/client-sales-list-identity";
import type { ClientSales2Filters } from "../src/modules/reports/client-sales-2.types";

function sqlText(call: { strings: readonly string[]; values: unknown[] }): string {
  return call.strings
    .map((s, i) => {
      const v = call.values[i] as { sql?: unknown } | undefined;
      return s + (v && typeof v === "object" && typeof v.sql === "string" ? v.sql : "");
    })
    .join("");
}

const filters = { page: 1, limit: 20 } as unknown as ClientSales2Filters;

describe("client-sales-2 parity fields (SD 2.0)", () => {
  beforeEach(() => {
    calls.length = 0;
    listRow = {
      client_id: 7,
      client_name: "Mijoz",
      created_at: new Date("2026-01-02T00:00:00Z"),
      category: "A",
      amount: new Prisma.Decimal(100),
      qty: new Prisma.Decimal(2),
      volume: new Prisma.Decimal(1),
      agent_name: "Agent",
      agent_code: "AG1",
      territory: "Z / R / C",
      phone: "+998901112233",
      address: "Toshkent, Chilonzor 5",
      firm_name: "Firma MChJ",
      is_active: true,
      supervisor_name: "Sv",
      visit_weekdays: [1],
      last_order_at: null
    };
  });

  it("clients[] rows include address and firm_name (and keep phone)", async () => {
    const res = await getClientSales2Report(1, filters);
    expect(res.clients[0]).toMatchObject({
      phone: "+998901112233",
      address: "Toshkent, Chilonzor 5",
      firm_name: "Firma MChJ"
    });
  });

  it("nullable address/firm_name map to empty string", async () => {
    listRow = { ...listRow, address: null, firm_name: null };
    const res = await getClientSales2Report(1, filters);
    expect(res.clients[0]).toMatchObject({ address: "", firm_name: "" });
    expect(mapClientSalesListIdentity({ address: "  ", firm_name: " " })).toEqual({ address: "", firm_name: "" });
  });

  it("list SQL selects address and firm_name from clients", async () => {
    await getClientSales2Report(1, filters);
    const sql = sqlText(calls[0]!);
    expect(sql).toContain("c.address");
    expect(sql).toContain("c.legal_name");
    expect(sql).toContain("AS firm_name");
  });

  it("still returns category_summary, agents_summary and totals", async () => {
    const res = await getClientSales2Report(1, filters);
    expect(Array.isArray(res.category_summary)).toBe(true);
    expect(Array.isArray(res.agents_summary)).toBe(true);
    expect(res.totals).toBeDefined();
  });

  it("parse accepts sum_from / sum_to / brand_ids", () => {
    const f = parseClientSales2Query({ sum_from: "1000", sum_to: "5000", brand_ids: "3,4" });
    expect(f.sum_from).toBe(1000);
    expect(f.sum_to).toBe(5000);
    expect(f.brand_ids).toEqual([3, 4]);
  });

  it("parse accepts client_tag_ids as alias of tag_ids and merges them", () => {
    expect(parseClientSales2Query({ client_tag_ids: "2,5" }).tag_ids).toEqual([2, 5]);
    expect(parseClientSales2Query({ tag_ids: "1", client_tag_ids: "2,1" }).tag_ids).toEqual([1, 2]);
    expect(parseClientSales2Query({}).tag_ids).toEqual([]);
  });
});
