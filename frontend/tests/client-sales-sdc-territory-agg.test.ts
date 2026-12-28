import { describe, expect, it } from "vitest";
import { aggregateTerritoryRows, pctFromOkb, type ClientRow } from "@/components/reports/client-sales-sdc/types";

function client(partial: Partial<ClientRow> & Pick<ClientRow, "client_id" | "territory">): ClientRow {
  return {
    client_id: partial.client_id,
    client_name: partial.client_name ?? "Клиент",
    created_at: partial.created_at ?? "2026-01-01",
    category: partial.category ?? "A",
    amount: partial.amount ?? "100",
    qty: partial.qty ?? "1",
    volume: partial.volume ?? "1",
    agent_name: partial.agent_name ?? "Агент",
    agent_code: partial.agent_code ?? "AG1",
    territory: partial.territory,
    phone: partial.phone ?? "",
    is_active: partial.is_active ?? true,
    supervisor_name: partial.supervisor_name ?? "",
    visit_days: partial.visit_days ?? "",
    last_purchase_at: partial.last_purchase_at ?? null
  };
}

describe("aggregateTerritoryRows", () => {
  it("does not set okb equal to akb for a single client", () => {
    const rows = aggregateTerritoryRows([client({ client_id: 1, territory: "Ташкент" })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.akb).toBe(1);
    expect(rows[0]!.okb).toBeNull();
    expect(rows[0]!.okb).not.toBe(rows[0]!.akb);
  });

  it("counts distinct client_id per territory for akb", () => {
    const rows = aggregateTerritoryRows([
      client({ client_id: 1, territory: "T1", amount: "10", qty: "1", volume: "1" }),
      client({ client_id: 1, territory: "T1", amount: "20", qty: "2", volume: "2" }),
      client({ client_id: 2, territory: "T1", amount: "5", qty: "1", volume: "1" })
    ]);
    expect(rows[0]!.akb).toBe(2);
    expect(rows[0]!.amount).toBe(35);
    expect(rows[0]!.okb).toBeNull();
  });
});

describe("pctFromOkb", () => {
  it("shows em dash when okb unknown", () => {
    expect(pctFromOkb(5, null)).toBe("—");
    expect(pctFromOkb(5, undefined)).toBe("—");
  });
});