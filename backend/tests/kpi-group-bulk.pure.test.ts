import { describe, expect, it } from "vitest";
import { unionPositiveIds } from "../src/modules/sales-directions/kpi-group-bulk.pure";

describe("unionPositiveIds", () => {
  it("adds new members and keeps the ones already linked", () => {
    expect(unionPositiveIds([2, 5], [5, 9])).toEqual([2, 5, 9]);
  });

  it("drops empty and non-positive ids", () => {
    expect(unionPositiveIds([1], [0, -3, 1.5, 4])).toEqual([1, 4]);
  });
});