import { describe, expect, it } from "vitest";
import {
  diaryRowAllowed,
  filterDealersDailySnapshot
} from "../src/modules/dashboard/dashboard.dealers-daily.scope";
import type { DealersDailyRow, DealersDailySnapshot } from "../src/modules/dashboard/dashboard.dealers-daily.types";

function row(branch: string, sum: number): DealersDailyRow {
  return {
    branch_key: branch,
    name: branch,
    sum,
    volume: 0,
    quantity: 0,
    planned_visits: 0,
    visited: 1,
    akb: 0,
    refusals: 0,
    not_visited: 0,
    photo_reports: 0,
    successful_visits_pct: 0,
    recommended_plan: 0,
    fact: sum,
    index_pct: 0
  };
}

describe("dealers daily scope", () => {
  it("keeps only the allowed branch", () => {
    const allowed = new Set(["andijon"]);
    expect(diaryRowAllowed({ branch_key: "Andijon", name: "Andijon" }, allowed)).toBe(true);
    expect(diaryRowAllowed({ branch_key: "Namangan", name: "Namangan" }, allowed)).toBe(false);
  });

  it("drops other branches from totals", () => {
    const snapshot: DealersDailySnapshot = {
      date: "2026-12-23",
      rows: [row("Andijon", 100), row("Xorazm", 50)],
      totals: {
        sum: 150,
        volume: 0,
        quantity: 0,
        planned_visits: 0,
        visited: 2,
        akb: 0,
        refusals: 0,
        not_visited: 0,
        photo_reports: 0,
        successful_visits_pct: 0,
        recommended_plan: 0,
        fact: 150,
        index_pct: 9
      }
    };
    const filtered = filterDealersDailySnapshot(snapshot, new Set(["andijon"]));
    expect(filtered.rows.map((r) => r.name)).toEqual(["Andijon"]);
    expect(filtered.totals.sum).toBe(100);
    expect(filtered.totals.visited).toBe(1);
  });
});
