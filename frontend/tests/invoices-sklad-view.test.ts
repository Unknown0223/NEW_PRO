import { describe, expect, it } from "vitest";
import {
  groupInvoiceFloorRows,
  invoiceFloorGroupKey,
  isInvoiceFloorWarehouseRole
} from "@/lib/invoices-sklad-view";

describe("invoices-sklad-view", () => {
  it("warehouse roles hide client context", () => {
    expect(isInvoiceFloorWarehouseRole("skladchik")).toBe(true);
    expect(isInvoiceFloorWarehouseRole("storekeeper")).toBe(true);
    expect(isInvoiceFloorWarehouseRole("gruzchik")).toBe(true);
    expect(isInvoiceFloorWarehouseRole("operator")).toBe(false);
    expect(isInvoiceFloorWarehouseRole("admin")).toBe(false);
  });

  it("groups by expeditor with docs/qty", () => {
    const rows = [
      { id: 1, number: "1", status: "picking", qty: "2", expeditor_display: "Azamat" },
      { id: 2, number: "2", status: "picking", qty: "3.5", expeditor_display: "Azamat" },
      { id: 3, number: "3", status: "picking", qty: "1", expeditor_display: "Suraj" }
    ];
    expect(invoiceFloorGroupKey(rows[0]!, "expeditor")).toBe("Azamat");
    const groups = groupInvoiceFloorRows(rows, "expeditor");
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ label: "Azamat", docs: 2, qty: 5.5 });
    expect(groups[1]).toMatchObject({ label: "Suraj", docs: 1, qty: 1 });
  });

  it("none group keeps flat list", () => {
    const rows = [{ id: 1, number: "1", status: "picking", qty: "1" }];
    expect(groupInvoiceFloorRows(rows, "none")).toEqual([
      { key: "", label: "", rows, docs: 1, qty: 1 }
    ]);
  });
});
