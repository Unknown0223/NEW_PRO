import { describe, expect, it } from "vitest";
import {
  deficitFromSeed,
  factCost,
  KPI_PCTS,
  shufflePercents,
  workedDays
} from "../src/modules/payroll/payroll-kpi-seed.pure";

describe("payroll-kpi-seed.pure", () => {
  it("shufflePercents returns multiset 70/80/90", () => {
    for (const seed of [1, 7, 42, 99, 1000]) {
      const p = shufflePercents(seed);
      expect([...p].sort()).toEqual([...KPI_PCTS].sort());
    }
  });

  it("shufflePercents differs across seeds (not all identical columns)", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((s) => shufflePercents(s));
    const firstCol = new Set(rows.map((r) => r[0]));
    expect(firstCol.size).toBeGreaterThan(1);
  });

  it("workedDays clamps deficit 0..10 and never exceeds plan", () => {
    expect(workedDays(22, 0)).toBe(22);
    expect(workedDays(22, 10)).toBe(12);
    expect(workedDays(22, 99)).toBe(12);
    expect(workedDays(5, 10)).toBe(1);
    expect(workedDays(0, 3)).toBe(0);
  });

  it("factCost matches plan × pct", () => {
    expect(factCost(1_000_000, 0.7)).toBe(700_000);
    expect(factCost(1_000_000, 0.8)).toBe(800_000);
    expect(factCost(1_000_000, 0.9)).toBe(900_000);
  });

  it("deficitFromSeed stays in 0..10", () => {
    for (let i = 0; i < 50; i++) {
      const d = deficitFromSeed(i * 17);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(10);
    }
  });
});
