import { describe, expect, it } from "vitest";
import {
  paymentMethodSelectOptions,
  paymentMethodSelectOptionsWithCurrent,
  resolvePaymentMethodDisplayLabel
} from "@/lib/payment-method-options";

describe("paymentMethodSelectOptions labels", () => {
  it("maps legacy payment_types keys to human names when catalog is empty", () => {
    const opts = paymentMethodSelectOptions({ payment_method_entries: [] }, ["naqd", "perechislenie"]);
    expect(opts.map((o) => o.label)).toEqual(["Наличные", "Перечисление"]);
    expect(opts.map((o) => o.value)).toEqual(["naqd", "perechislenie"]);
  });

  it("does not use a raw stored key as the current option label", () => {
    const opts = paymentMethodSelectOptionsWithCurrent(
      { payment_method_entries: [] },
      ["naqd"],
      "terminal"
    );
    const current = opts.find((o) => o.value === "terminal");
    expect(current?.label).toBe("Терминал");
  });

  it("resolvePaymentMethodDisplayLabel still maps known legacy keys", () => {
    expect(resolvePaymentMethodDisplayLabel("naqd")).toBe("Наличные");
  });

  it("keeps stored name value without a second catalog row of the same label", () => {
    const opts = paymentMethodSelectOptionsWithCurrent(
      {
        payment_method_entries: [{ id: "1", name: "Naxt", code: "001", active: true }]
      },
      null,
      "Naxt"
    );
    expect(opts.filter((o) => o.label === "Naxt")).toHaveLength(1);
    expect(opts[0]).toEqual({ value: "Naxt", label: "Naxt" });
  });
});
