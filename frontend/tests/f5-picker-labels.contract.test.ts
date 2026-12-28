import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F5 picker labels hide codes when a name exists", () => {
  it("order create lock hint shows slot name, not work_slot_code", () => {
    const text = src("components/orders/order-create-agent-lock-hint.tsx");
    expect(text).not.toMatch(/Место: \{slot1\.work_slot_code\}/);
    expect(text).toMatch(/work_slot_label|catalogPickerTitle/);
  });

  it("order detail replace-product option shows name without SKU prefix", () => {
    const text = src("components/orders/order-detail/products-table.tsx");
    expect(text).not.toMatch(/\{p\.sku\} — \{p\.name\}/);
    expect(text).toMatch(/catalogPickerTitle/);
  });

  it("exchange pickers show product name without SKU", () => {
    const text = src("components/orders/exchange-order-create-panel.tsx");
    expect(text).not.toMatch(/\{r\.sku\} — \{r\.name\}/);
    expect(text).not.toMatch(/\{p\.sku\} — \{p\.name\}/);
    expect(text).toMatch(/catalogPickerTitle/);
  });

  it("order create catalog does not print SKU under the product name", () => {
    const text = src("components/orders/order-create/view/order-create-catalog-section.tsx");
    expect(text).not.toMatch(/\{p\.sku\}/);
  });

  it("shelf return line does not put SKU in the product subtitle", () => {
    const text = src("components/orders/order-create/polki-return-line-row.tsx");
    expect(text).not.toMatch(/\[r\.sku, r\.unit\]/);
  });

  it("return auto-bonus preview does not print SKU under the name", () => {
    const text = src(
      "components/orders/order-create/view/polki-shelf-return/return-auto-bonus-preview-table.tsx"
    );
    expect(text).not.toMatch(/\{l\.sku\}/);
  });

  it("orders list expanded product cell leads with name, not SKU", () => {
    const text = src("components/orders/orders-list/order-line-products-table.tsx");
    expect(text).not.toMatch(/<div className="font-medium">\{code\}<\/div>/);
    expect(text).toMatch(/catalogPickerTitle|p\.name/);
  });

  it("order history agent and client labels prefer name over code", () => {
    const text = src("components/orders/order-history/build-order-history-data.ts");
    expect(text).not.toMatch(/\$\{code\}\\n\[\$\{name\}\]/);
    expect(text).not.toMatch(/\$\{code\} \$\{name\}/);
    expect(text).toMatch(/staffPickerDisplayName|catalogPickerTitle/);
  });

  it("order history actor is name without login parentheses", () => {
    const text = src("components/orders/order-history/build-order-history-data.ts");
    expect(text).not.toMatch(/formatUserNameLogin/);
    expect(text).toMatch(/user_name/);
  });

  it("bonus rule product tree shows name without SKU prefix", () => {
    const text = src("components/bonus-rules/bonus-rule-product-category-tree.tsx");
    expect(text).not.toMatch(/\{p\.sku\}[\s\S]{0,80}\{p\.name\}/);
    expect(text).toMatch(/catalogPickerTitle/);
  });

  it("bonus rule and strategy direction pickers hide [code]", () => {
    const rule = src("components/bonus-rules/bonus-rule-order-scope-dialog.tsx");
    const strategy = src("components/bonus-strategies/bonus-strategy-scope-dialog.tsx");
    expect(rule).not.toMatch(/\[\{r\.code\}\]/);
    expect(strategy).not.toMatch(/\[\{r\.code\}\]/);
  });

  it("bonus strategy scope summary does not print raw branch codes or #ids", () => {
    const text = src("components/bonus-strategies/bonus-strategy-form.tsx");
    expect(text).not.toMatch(/scope\.scope_branch_codes\.join/);
    expect(text).not.toMatch(/scope_agent_user_ids\.map\(\(id\) => `#\$\{id\}`\)/);
    expect(text).not.toMatch(/scope_trade_direction_ids\.map\(\(id\) => `#\$\{id\}`\)/);
  });

  it("orders list product filter keeps SKU in search only", () => {
    const text = src("components/orders/orders-list/orders-filters-grid.tsx");
    expect(text).toMatch(/title: p\.name/);
    expect(text).toMatch(/searchText: \[p\.name, p\.sku\]/);
  });
});
