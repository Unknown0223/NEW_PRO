import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("OrderHistoryView chronology", () => {
  it("Хронология изменений Timeline blokini ko‘rsatmaydi", () => {
    const src = readFileSync(
      join(__dirname, "../components/orders/order-history-view.tsx"),
      "utf8"
    );
    expect(src).not.toMatch(/Хронология изменений/);
    expect(src).not.toMatch(/HistoryTimeline/);
    expect(src).not.toMatch(/useEntityHistory/);
    expect(src).toMatch(/OrderHistoryInfoSection/);
  });
});
