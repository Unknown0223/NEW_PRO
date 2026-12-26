import { describe, expect, it } from "vitest";
import {
  compareMoneyDesc,
  countsInCompanyExpenseSummary,
  expenseVoidReason
} from "../src/modules/expenses/expenses.summary.pure";

describe("company expense summary rules", () => {
  it("counts only approved live rows", () => {
    expect(countsInCompanyExpenseSummary({ status: "approved", deleted_at: null })).toBe(true);
    expect(countsInCompanyExpenseSummary({ status: "draft", deleted_at: null })).toBe(false);
    expect(countsInCompanyExpenseSummary({ status: "rejected", deleted_at: null })).toBe(false);
    expect(countsInCompanyExpenseSummary({ status: "approved", deleted_at: new Date() })).toBe(false);
  });

  it("sorts money by numeric value", () => {
    expect(["9", "100", "20"].sort(compareMoneyDesc)).toEqual(["100", "20", "9"]);
  });

  it("accepts both archive reason query names", () => {
    expect(expenseVoidReason({ cancel_reason_ref: "  kassa  " })).toBe("kassa");
    expect(expenseVoidReason({ delete_reason_ref: "a", cancel_reason_ref: "b" })).toBe("a");
    expect(expenseVoidReason({})).toBeNull();
  });
});
