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
import { formatWeekdays, mapClientSalesListEnrichment } from "../src/modules/reports/client-sales-list-columns";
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

describe("client-sales-2 list columns (SDC)", () => {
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
      is_active: true,
      supervisor_name: "Super Visor",
      visit_weekdays: [3, 1],
      last_order_at: new Date("2026-11-20T10:00:00Z")
    };
  });

  it("clients[] rows include is_active, supervisor_name, visit_days, last_purchase_at and keep phone", async () => {
    const res = await getClientSales2Report(1, filters);
    const row = res.clients[0];
    expect(row).toMatchObject({
      phone: "+998901112233",
      is_active: true,
      supervisor_name: "Super Visor",
      visit_days: "Пн,Ср",
      last_purchase_at: "2026-11-20"
    });
  });

  it("falls back for missing values", async () => {
    listRow = { ...listRow, is_active: null, supervisor_name: null, visit_weekdays: null, last_order_at: null };
    const res = await getClientSales2Report(1, filters);
    expect(res.clients[0]).toMatchObject({
      is_active: false,
      supervisor_name: "—",
      visit_days: "",
      last_purchase_at: null
    });
  });

  it("list SQL joins is_active, supervisor via agent, days_agg and last_orders", async () => {
    await getClientSales2Report(1, filters);
    const sql = sqlText(calls[0]!);
    expect(sql).toContain("c.is_active");
    expect(sql).toContain("supervisor_user_id");
    expect(sql).toContain("days_agg AS (");
    expect(sql).toContain("client_agent_assignments");
    expect(sql).toContain("last_orders AS (");
  });

  it("helpers", () => {
    expect(formatWeekdays([7, 2, 0, 9])).toBe("Вт,Вс");
    expect(
      mapClientSalesListEnrichment({ is_active: false, supervisor_name: " ", visit_weekdays: [], last_order_at: null })
    ).toEqual({ is_active: false, supervisor_name: "—", visit_days: "", last_purchase_at: null });
  });
});
