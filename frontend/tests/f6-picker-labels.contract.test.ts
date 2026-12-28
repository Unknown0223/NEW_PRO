import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const frontendRoot = join(__dirname, "..");

function src(rel: string): string {
  return readFileSync(join(frontendRoot, rel), "utf8");
}

describe("F6 picker labels hide codes when a name exists", () => {
  it("payment edit expeditor option is name only, not login · FIO", () => {
    const text = src("components/payments/edit-payment-dialog.tsx");
    expect(text).not.toMatch(/r\.login \? `\$\{r\.login\} · `/);
    expect(text).toMatch(/staffPickerDisplayName/);
  });

  it("client payments direction chip uses catalog name helper", () => {
    const text = src("components/payments/client-payments-workspace.tsx");
    expect(text).toMatch(/tradeDirectionVisibleName/);
  });

  it("expeditor payment requests direction cell uses catalog name helper", () => {
    const text = src("components/payments/expeditor-payment-requests-workspace.tsx");
    expect(text).toMatch(/tradeDirectionVisibleName/);
  });

  it("bank transfer detail and candidates show client name without #id", () => {
    const text = src("components/payments/bank-transfers/bank-transfers-workspace.tsx");
    expect(text).not.toMatch(/assigned_client\.name\} \(#\$\{detail\.assigned_client\.id\}\)/);
    expect(text).not.toMatch(/#\{c\.id\} \{c\.name\}/);
  });

  it("currency rate pickers show catalog name, not ISO code alone", () => {
    const text = src("components/currency-rates/currency-rates-workspace.tsx");
    expect(text).toMatch(/catalogPickerTitle|currencyVisibleName/);
  });

  it("cash desk attach modal stays name-only", () => {
    const text = src("components/role-link-picker/role-link-users-modal.tsx");
    expect(text).toMatch(/staffPickerDisplayName/);
    expect(text).not.toMatch(/login · /);
  });

  it("dashboard payment method legacy keys use catalog display names", () => {
    const text = src("components/dashboard/finance/payment-method-options.ts");
    expect(text).toMatch(/resolvePaymentMethodDisplayLabel/);
    expect(text).not.toMatch(/value: x, label: x/);
  });
});
