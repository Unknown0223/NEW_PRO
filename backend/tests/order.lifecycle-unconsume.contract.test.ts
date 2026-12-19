import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("order.lifecycle stock revert contract", () => {
  it("confirmed→new unconsume ni chaqiradi", () => {
    const src = readFileSync(
      join(__dirname, "../src/modules/orders/domain/order.lifecycle.ts"),
      "utf8"
    );
    expect(src).toMatch(/orderStatusStockEffect/);
    expect(src).toMatch(/\bunconsume\b/);
    expect(src).toMatch(/stockEffect === "unconsume"/);
  });
});
