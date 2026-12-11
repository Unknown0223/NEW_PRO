import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StaffListFiltersRow } from "@/components/staff/staff-list-filters-row";

afterEach(() => cleanup());

describe("StaffListFiltersRow", () => {
  it("always shows branch and optional role/position when wired", () => {
    render(
      <StaffListFiltersRow
        draftBranch=""
        onDraftBranch={vi.fn()}
        branchOptions={["Andijon"]}
        draftRole=""
        onDraftRole={vi.fn()}
        roleOptions={[{ value: "operator", label: "Оператор" }]}
        draftPosition=""
        onDraftPosition={vi.fn()}
        positionOptions={["Кассир"]}
      />
    );

    expect(screen.getByLabelText("Филиалы")).toBeTruthy();
    expect(screen.getByLabelText("Системная роль")).toBeTruthy();
    expect(screen.getByLabelText("Должность")).toBeTruthy();
    expect(screen.queryByLabelText("Склад")).toBeNull();
  });

  it("shows warehouse when warehouse handlers are provided", () => {
    render(
      <StaffListFiltersRow
        draftBranch=""
        onDraftBranch={vi.fn()}
        branchOptions={["Andijon"]}
        draftWarehouseId=""
        onDraftWarehouseId={vi.fn()}
        warehouseOptions={[{ id: 7, name: "Основной" }]}
      />
    );

    expect(screen.getByLabelText("Склад")).toBeTruthy();
    expect(screen.getByText("Основной")).toBeTruthy();
  });
});
