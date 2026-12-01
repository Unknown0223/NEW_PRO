import { describe, expect, it } from "vitest";
import {
  computeRecommendedPlan,
  successVisitPct
} from "../src/modules/dashboard/dashboard.dealers-daily.recommended";

describe("computeRecommendedPlan", () => {
  it("uses remaining daily pace when behind plan", () => {
    const r = computeRecommendedPlan({
      monthlyPlan: 3000,
      soldMtd: 1000,
      totalWorkingDays: 30,
      workedDays: 10,
      dayFact: 80
    });
    // acPlan = (3000-1000)/20 = 100; moPlan = 100; tplan = 100
    expect(r.recommended).toBe(100);
    expect(r.fact).toBe(80);
    expect(r.index).toBe(80);
  });

  it("falls back to moPlan when overfulfilled (acPlan < 0)", () => {
    const r = computeRecommendedPlan({
      monthlyPlan: 1000,
      soldMtd: 1200,
      totalWorkingDays: 20,
      workedDays: 10,
      dayFact: 50
    });
    // moPlan = 50; acPlan = -20; tplan = moPlan
    expect(r.recommended).toBe(50);
    expect(r.index).toBe(100);
  });

  it("returns zero index without monthly plan", () => {
    const r = computeRecommendedPlan({
      monthlyPlan: 0,
      soldMtd: 0,
      totalWorkingDays: 20,
      workedDays: 5,
      dayFact: 10
    });
    expect(r.index).toBe(0);
  });
});

describe("successVisitPct", () => {
  it("is akb/planned percent", () => {
    expect(successVisitPct(1, 625)).toBe(0.16);
    expect(successVisitPct(0, 0)).toBe(0);
  });
});
