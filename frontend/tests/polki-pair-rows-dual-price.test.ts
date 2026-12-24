import { describe, expect, it } from "vitest";
import { buildPolkiPairRows } from "../components/orders/order-create/utils";
import type { PolkiClientItem } from "../components/orders/order-create/types";

function item(
  qty: string,
  price: string,
  isBonus = false
): PolkiClientItem {
  return {
    product_id: 145,
    sku: "MINI-4",
    name: "POMPI MINI №-4",
    unit: "dona",
    qty,
    price,
    is_bonus: isBonus,
    order_id: 1,
    order_number: "d0_5996",
    category_id: 1
  };
}

describe("buildPolkiPairRows dual price", () => {
  it("ikki pullik narxni oxirgi qator bilan almashtirmaydi", () => {
    const rows = buildPolkiPairRows(
      [item("2", "23300"), item("12", "25500"), item("1", "0", true)],
      []
    );
    const row = rows.find((r) => r.product_id === 145);
    expect(row?.max_paid).toBe(14);
    expect(row?.max_bonus).toBe(1);
    expect(row?.unit_price_paid).toBeCloseTo(352600 / 14, 6);
    expect((row?.unit_price_paid ?? 0) * 7).toBeCloseTo(176300, 4);
  });
});
