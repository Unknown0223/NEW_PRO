import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { buildClientSalesMapHref } from "@/components/reports/client-sales-sdc/build-map-href";
import { ClientsTablePanel } from "@/components/reports/client-sales-2/clients-table";
import { AgentsTablePanel } from "@/components/reports/client-sales-2/agents-table";
import { EMPTY_SELECTION_HINT, cmpValues, type ClientRow } from "@/components/reports/client-sales-2/types";

const row = (id: number, name: string, amount: string): ClientRow => ({
  client_id: id,
  client_name: name,
  created_at: "2026-11-01T00:00:00Z",
  category: "A",
  amount,
  qty: "1",
  volume: "1",
  agent_name: "Ag",
  agent_code: "A1",
  territory: "T",
  phone: ""
});

describe("client-sales-2 map href wiring", () => {
  it("reuses SDC builder: empty → null, dedupe, drops invalid ids", () => {
    expect(buildClientSalesMapHref([])).toBeNull();
    expect(buildClientSalesMapHref([3, 1, 1, 0, -2, 1.5])).toBe("/clients/map?ids=3,1");
  });

  it("empty-selection hint text", () => {
    expect(EMPTY_SELECTION_HINT).toBe("Сначала отметьте клиентов");
  });

  it("cmpValues sorts numbers and strings", () => {
    expect(cmpValues(1, 2, "asc")).toBeLessThan(0);
    expect(cmpValues(1, 2, "desc")).toBeGreaterThan(0);
    expect(cmpValues("б", "а", "asc")).toBeGreaterThan(0);
  });
});

describe("client-sales-2 tab panels", () => {
  afterEach(cleanup);
  const baseProps = {
    loading: false,
    total: 2,
    totalAmount: "30",
    page: 1,
    limit: 50,
    canExport: false,
    exporting: false,
    search: "",
    onSearch: () => {},
    onLimit: () => {},
    onPage: () => {},
    onExport: () => {}
  };

  it("clients panel renders checkboxes and reports toggles", () => {
    const onToggle = vi.fn();
    const onTogglePage = vi.fn();
    render(
      <ClientsTablePanel {...baseProps} rows={[row(1, "Alfa", "10"), row(2, "Beta", "20")]} selected={new Set([1])} onToggle={onToggle} onTogglePage={onTogglePage} />
    );
    const alfa = screen.getByLabelText("Выбрать Alfa") as HTMLInputElement;
    expect(alfa.checked).toBe(true);
    fireEvent.click(screen.getByLabelText("Выбрать Beta"));
    expect(onToggle).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByLabelText("Выбрать все на странице"));
    expect(onTogglePage).toHaveBeenCalledTimes(1);
    expect(onTogglePage.mock.calls[0][0]).toBe(true);
    expect(onTogglePage.mock.calls[0][1]).toHaveLength(2);
  });

  it("agents panel renders without client checkboxes", () => {
    render(<AgentsTablePanel rows={[]} loading={false} canExport={false} exporting={false} onExport={() => {}} />);
    expect(screen.queryByLabelText("Выбрать все на странице")).toBeNull();
    expect(screen.getByPlaceholderText("Поиск в таблице агентов")).toBeTruthy();
  });
});
