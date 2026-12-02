import { describe, expect, it } from "vitest";
import { applyReportBuilderRowDisplayLabels } from "../src/modules/report-builder/report-builder.display-labels.pure";
import type { PaymentMethodEntryDto, PriceTypeEntryDto } from "../src/modules/tenant-settings/finance-refs";

const pmEntries: PaymentMethodEntryDto[] = [
  {
    id: "pm-cash",
    name: "Наличка",
    code: "naqd",
    currency_code: "UZS",
    sort_order: 1,
    comment: null,
    color: null,
    active: true,
    sync_with_1c: false
  }
];

const ptEntries: PriceTypeEntryDto[] = [
  {
    id: "pt-1",
    name: "Опт",
    code: "OPT",
    payment_method_id: "pm-cash",
    kind: "sale",
    sort_order: 1,
    comment: null,
    active: true,
    manual: false,
    attached_clients_only: false
  }
];

describe("applyReportBuilderRowDisplayLabels", () => {
  it("replaces order_status and order_type codes with RU names", () => {
    const [row] = applyReportBuilderRowDisplayLabels(
      [{ order_status: "delivered", order_type: "return", product_name: "X" }],
      pmEntries,
      ptEntries
    );
    expect(row?.order_status).toBe("Доставлен");
    expect(row?.order_type).toBe("Возврат с полки");
    expect(row?.product_name).toBe("X");
  });

  it("resolves payment_method catalog ref and legacy code to human name", () => {
    const [fromCatalog] = applyReportBuilderRowDisplayLabels(
      [{ payment_method: "naqd" }],
      pmEntries,
      ptEntries
    );
    expect(fromCatalog?.payment_method).toBe("Наличка");

    const [legacy] = applyReportBuilderRowDisplayLabels(
      [{ payment_method: "plastik" }],
      [],
      []
    );
    expect(legacy?.payment_method).toBe("Пластик");
  });

  it("resolves bare numeric payment refs via sort_order; hides unmatched digits", () => {
    const [bySort] = applyReportBuilderRowDisplayLabels(
      [{ payment_method: "1" }],
      pmEntries,
      ptEntries
    );
    expect(bySort?.payment_method).toBe("Наличка");

    const [orphan] = applyReportBuilderRowDisplayLabels(
      [{ payment_method: "999" }],
      pmEntries,
      ptEntries
    );
    expect(orphan?.payment_method).toBe("");
  });

  it("resolves price_type_ref code to catalog name", () => {
    const [row] = applyReportBuilderRowDisplayLabels(
      [{ price_type_ref: "OPT" }],
      pmEntries,
      ptEntries
    );
    expect(row?.price_type_ref).toBe("Опт");
  });

  it("resolves price_type_ref bare payment digit via payment sort_order", () => {
    const [row] = applyReportBuilderRowDisplayLabels(
      [{ price_type_ref: "1" }],
      pmEntries,
      ptEntries
    );
    expect(row?.price_type_ref).toBe("Наличка");
  });
});
