import { describe, expect, it } from "vitest";
import { virtualPivotEmptyMessage } from "@/lib/virtual-pivot-empty-message";

describe("virtualPivotEmptyMessage", () => {
  it("prefers API error over empty-period copy", () => {
    expect(
      virtualPivotEmptyMessage({
        isLoading: false,
        isError: true,
        rawRowsLength: 0,
        isComputing: false
      })
    ).toMatch(/Не удалось загрузить/);
  });

  it("uses non-period copy when hasDateFilter is false", () => {
    expect(
      virtualPivotEmptyMessage({
        isLoading: false,
        isError: false,
        rawRowsLength: 0,
        isComputing: false,
        hasDateFilter: false
      })
    ).toMatch(/Проверьте фильтры/);
  });

  it("keeps period copy by default", () => {
    expect(
      virtualPivotEmptyMessage({
        isLoading: false,
        isError: false,
        rawRowsLength: 0,
        isComputing: false
      })
    ).toMatch(/выбранный период/);
  });
});
