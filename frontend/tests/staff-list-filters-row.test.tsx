import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StaffListFiltersRow } from "@/components/staff/staff-list-filters-row";

afterEach(() => cleanup());

function renderFilters(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("StaffListFiltersRow", () => {
  it("always shows branch and optional role/position when wired", () => {
    renderFilters(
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
    renderFilters(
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

  it("shows the city name and keeps the stored code as the option value", () => {
    renderFilters(
      <StaffListFiltersRow
        draftBranch=""
        onDraftBranch={vi.fn()}
        branchOptions={["Andijon"]}
        draftCity=""
        onDraftCity={vi.fn()}
        cityOptions={["XR_YANGIARIQ"]}
      />
    );

    const option = screen.getByRole("option", { name: "Yangiariq" });
    expect(option).toHaveProperty("value", "XR_YANGIARIQ");
    expect(screen.queryByRole("option", { name: "XR_YANGIARIQ" })).toBeNull();
  });
});
