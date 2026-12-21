import { describe, expect, it } from "vitest";
import { unionBranchKeys } from "../src/modules/sales-directions/kpi-group-branch-keys.pure";

describe("unionBranchKeys", () => {
  it("adds new branches and keeps the ones already linked", () => {
    expect(unionBranchKeys(["Андижан"], ["андижан", "Наманган"])).toEqual(["Андижан", "Наманган"]);
  });

  it("drops blank names", () => {
    expect(unionBranchKeys(["  "], ["Коканд", ""])).toEqual(["Коканд"]);
  });
});
