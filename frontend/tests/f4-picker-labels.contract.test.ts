import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NAV_PERM } from "@/components/dashboard/nav-permission-keys";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F4 picker labels hide codes when a name exists", () => {
  it("material report product filter shows name without SKU prefix", () => {
    const text = src("components/stock/material-report-workspace.tsx");
    expect(text).not.toMatch(/p\.sku\} · \{p\.name/);
    expect(text).toMatch(/catalogPickerTitle/);
  });

  it("inventory take product picker shows name without SKU column in the pick list", () => {
    const text = src("components/stock/inventory-take-editor.tsx");
    expect(text).not.toMatch(/font-mono text-xs text-muted-foreground">\{p\.sku\}/);
    expect(text).toMatch(/catalogPickerTitle/);
  });

  it("goods receipt product row does not print SKU under the name", () => {
    const text = src("components/stock/goods-receipt-new-workspace.tsx");
    expect(text).not.toMatch(/<span>\{p\.sku\}<\/span>/);
  });

  it("warehouse block staff options show name without login", () => {
    const text = src("components/stock/warehouse-blocks-workspace.tsx");
    expect(text).not.toMatch(/u\.login \? ` \(\$\{u\.login\}\)`/);
    expect(text).toMatch(/staffPickerDisplayName/);
  });

  it("warehouse role-link modal shows staff name without login", () => {
    const text = src("components/role-link-picker/role-link-users-modal.tsx");
    expect(text).not.toMatch(/`\$\{name\} \(\$\{login\}\)`/);
    expect(text).toMatch(/staffPickerDisplayName/);
    expect(text).toMatch(/u\.login\.toLowerCase\(\)\.includes\(q\)/);
  });

  it("supplier reconciliation nav matches balances view used by the API", () => {
    expect(NAV_PERM.suppliersReconciliation).toContain("suppliers.balansy.view");
    expect(NAV_PERM.suppliersReconciliation).not.toContain("suppliers.akt.view");
  });

  it("stock transfer actor summary shows name without login parentheses", () => {
    const text = src("app/(dashboard)/stock/transfers/page.tsx");
    expect(text).not.toMatch(/\$\{n\} \(\$\{l\}\)/);
    expect(text).toMatch(/staffPickerDisplayName/);
  });

  it("correction price type picker shows catalog name, not the stored key", () => {
    const text = src("app/(dashboard)/stock/correction/page.tsx");
    expect(text).not.toMatch(/<option key=\{pt\} value=\{pt\}>/);
    expect(text).toMatch(/pt\.label/);
    expect(text).toMatch(/loadCorrectionPriceTypeOptions/);
  });
});
