import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(__dirname, "../app/(dashboard)/reports/client-sales-4/page.tsx"),
  "utf8"
);

describe("client-sales-4 filters labels", () => {
  it("uses floatLabelWhenSelected so empty filters are not double-labeled", () => {
    expect(src).toMatch(/floatLabelWhenSelected/);
  });

  it("names territory filters Зона / Область / Город", () => {
    expect(src).toMatch(/placeholder="Зона"/);
    expect(src).toMatch(/placeholder="Область"/);
    expect(src).toMatch(/placeholder="Город"/);
    expect(src).not.toMatch(/Территория [123]/);
  });

  it("uses Тип заказа and Консигнация empty label without Все as default caption", () => {
    expect(src).toMatch(/placeholder="Тип заказа"/);
    expect(src).toMatch(/emptyLabel="Консигнация"/);
    expect(src).not.toMatch(/<option value="all">Все<\/option>/);
  });
});
