import { describe, expect, it } from "vitest";
import { resolveReturnWarehouseId } from "../src/modules/returns/returns-enhanced.warehouse.pure";

describe("resolveReturnWarehouseId", () => {
  it("prefers source order / agent return over first active (Fargona)", () => {
    expect(
      resolveReturnWarehouseId({
        sourceOrderWarehouseId: 7,
        fallbackFirstActiveWarehouseId: 1
      })
    ).toBe(7);

    expect(
      resolveReturnWarehouseId({
        agentReturnWarehouseId: 7,
        sourceOrderWarehouseId: 7,
        fallbackFirstActiveWarehouseId: 1
      })
    ).toBe(7);

    // Aniq tanlov eng yuqori
    expect(
      resolveReturnWarehouseId({
        explicitWarehouseId: 4,
        sourceOrderWarehouseId: 7,
        fallbackFirstActiveWarehouseId: 1
      })
    ).toBe(4);
  });

  it("does not jump to unrelated first warehouse when order warehouse known", () => {
    expect(
      resolveReturnWarehouseId({
        explicitWarehouseId: null,
        agentReturnWarehouseId: null,
        sourceOrderWarehouseId: 7,
        dedicatedReturnWarehouseId: null,
        fallbackFirstActiveWarehouseId: 1
      })
    ).toBe(7);
  });

  it("po zakaz: manba zakaz ombori agent Fargona return omboridan oldin", () => {
    expect(
      resolveReturnWarehouseId({
        explicitWarehouseId: null,
        agentReturnWarehouseId: 1,
        sourceOrderWarehouseId: 4,
        clientWarehouseId: 4,
        fallbackFirstActiveWarehouseId: 1
      })
    ).toBe(4);
  });
});
