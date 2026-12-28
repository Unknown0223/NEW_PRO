import { describe, expect, it } from "vitest";
import {
  formatLockRemainingShortRu,
  formatLoginLockoutMessageRu,
  remainingLockMs
} from "@/lib/login-lockout-message";

describe("formatLockRemainingShortRu", () => {
  it("formats seconds and minutes", () => {
    expect(formatLockRemainingShortRu(12_000)).toBe("12 с");
    expect(formatLockRemainingShortRu(125_000)).toBe("2 мин 5 с");
  });
});

describe("formatLoginLockoutMessageRu", () => {
  it("shows seconds and minutes", () => {
    expect(formatLoginLockoutMessageRu(12_000)).toContain("12 с");
    expect(formatLoginLockoutMessageRu(125_000)).toContain("2 мин 5 с");
  });
});

describe("remainingLockMs", () => {
  it("never goes negative", () => {
    expect(remainingLockMs(1000, 2000)).toBe(0);
    expect(remainingLockMs(5000, 2000)).toBe(3000);
  });
});
