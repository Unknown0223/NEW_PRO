import { describe, expect, it } from "vitest";
import { cashTransactionsDeskSql } from "../src/modules/reports/cash-transactions-report.desk.pure";

describe("cashTransactionsDeskSql", () => {
  it("qualifies cash_desk_id so a client join does not hide the kassa filter", () => {
    const payment = cashTransactionsDeskSql("p", 3);
    const expense = cashTransactionsDeskSql("e", 3);
    const supplier = cashTransactionsDeskSql("sp", 3);
    expect(payment.strings.join("")).toContain("p.cash_desk_id");
    expect(expense.strings.join("")).toContain("e.cash_desk_id");
    expect(supplier.strings.join("")).toContain("sp.cash_desk_id");
    expect(payment.values).toEqual([3]);
    for (const sql of [payment, expense, supplier]) {
      expect(sql.strings.join("")).not.toMatch(/(^|\s)cash_desk_id/);
    }
  });

  it("adds no desk filter when the kassa is not selected", () => {
    expect(cashTransactionsDeskSql("p").values).toEqual([]);
    expect(cashTransactionsDeskSql("p").strings.join("").trim()).toBe("");
  });
});
