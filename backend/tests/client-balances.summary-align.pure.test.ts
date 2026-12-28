import { describe, expect, it } from "vitest";
import { foldInactiveAgentsIntoUnassigned } from "../src/modules/client-balances/client-balances.agents.pure";
import { debtAgingFromClientNets } from "../src/modules/dashboard/dashboard.sales.debt-aging.pure";

describe("foldInactiveAgentsIntoUnassigned", () => {
  it("keeps an inactive agent's clients in the total under Без агента", () => {
    const rows = foldInactiveAgentsIntoUnassigned([
      {
        agent_id: 1,
        is_active: true,
        clients_count: 2,
        balance: "-100",
        legacy_debt: "1",
        current_debt: "2",
        payment_amounts: [{ label: "Naxt", amount: "5" }]
      },
      {
        agent_id: 2,
        is_active: false,
        clients_count: 1,
        balance: "-30",
        legacy_debt: "3",
        current_debt: "4",
        payment_amounts: [{ label: "Naxt", amount: "1" }]
      }
    ]);
    expect(rows.map((r) => r.agent_id)).toEqual([1, null]);
    const unassigned = rows.find((r) => r.agent_id == null)!;
    expect(unassigned.clients_count).toBe(1);
    expect(unassigned.balance).toBe("-30");
    expect(rows.reduce((s, r) => s + Number(r.balance), 0)).toBe(-130);
  });
});

describe("debtAgingFromClientNets", () => {
  it("counts only clients who owe and ignores order gross", () => {
    const debt = debtAgingFromClientNets([
      { net: -100, ageDays: 3 },
      { net: -50, ageDays: 40 },
      { net: 20, ageDays: 1 }
    ]);
    expect(debt.total).toBe(150);
    expect(debt.debtors).toBe(2);
    expect(debt.buckets.d0_7).toBe(100);
    expect(debt.buckets.d30_plus).toBe(50);
  });
});
