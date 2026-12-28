import { describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "@/components/orders/order-detail/copyable-text";

describe("copyTextToClipboard", () => {
  it("bo‘sh matnni nusxalamaydi", async () => {
    expect(await copyTextToClipboard("   ")).toBe(false);
  });

  it("clipboard.writeText chaqiradi", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis, "navigator", {
      value: { clipboard: { writeText } },
      configurable: true
    });
    expect(await copyTextToClipboard(" wr_1173 ")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("wr_1173");
  });
});
