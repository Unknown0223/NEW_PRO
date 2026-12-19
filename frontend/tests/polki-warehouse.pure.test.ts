import { describe, expect, it } from "vitest";
import { polkiWarehousesWithSource } from "../components/orders/order-create/polki-warehouse.pure";

describe("polkiWarehousesWithSource", () => {
  it("keeps source order warehouse in the list when scope dropped it", () => {
    const list = polkiWarehousesWithSource([{ id: 1, name: "Фаргона" }], {
      id: 4,
      name: "Коканд"
    });
    expect(list.map((w) => w.id)).toEqual([4, 1]);
    expect(list[0]?.name).toBe("Коканд");
  });

  it("does not duplicate a warehouse already in the list", () => {
    const list = polkiWarehousesWithSource(
      [
        { id: 4, name: "Коканд" },
        { id: 1, name: "Фаргона" }
      ],
      { id: 4, name: "Коканд" }
    );
    expect(list.map((w) => w.id)).toEqual([4, 1]);
  });
});
