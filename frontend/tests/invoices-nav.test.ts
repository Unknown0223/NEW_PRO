import { describe, expect, it } from "vitest";
import { dashboardInvoicesNav } from "@/components/dashboard/nav-config";
import { NAV_PERM } from "@/components/dashboard/nav-permission-keys";

describe("«Накладные» nav", () => {
  it("faqat mavjud sahifalar — placeholder/`#` yo‘q", () => {
    expect(dashboardInvoicesNav.items.map((i) => i.href)).toEqual([
      "/invoices/assembly",
      "/invoices/shipment",
      "/invoices/returns"
    ]);
    for (const item of dashboardInvoicesNav.items) {
      expect(item.placeholder, item.label).toBeFalsy();
      expect(item.disabled, item.label).toBeFalsy();
    }
  });

  it("har bir band structured view kaliti + haqiqiy legacy «Список» kaliti bilan ochiladi", () => {
    expect(NAV_PERM.invoicesAssembly).toContain("invoices.sborochnye.view");
    expect(NAV_PERM.invoicesAssembly).toContain(
      "invoices.sborochnye_nakladnye.sborochnyy_nakladnoy_spisok"
    );
    expect(NAV_PERM.invoicesShipment).toContain("invoices.otgruzochnye.view");
    expect(NAV_PERM.invoicesShipment).toContain(
      "invoices.otgruzochnye_nakladnye.otgruzochnyy_nakladnoy_spisok"
    );
    expect(NAV_PERM.invoicesReturns).toContain("invoices.vozvratnye.view");
    expect(NAV_PERM.invoicesReturns).toContain(
      "invoices.vozvratnye_nakladnye.vozvrat_nakladnoy_spisok"
    );
  });
});
