import { describe, expect, it } from "vitest";
import { isLoginAccountOpen } from "../src/modules/auth/login-account-open.pure";

describe("isLoginAccountOpen", () => {
  it("allows only active users without dismissed_at", () => {
    expect(isLoginAccountOpen({ is_active: true, dismissed_at: null })).toBe(true);
    expect(isLoginAccountOpen({ is_active: false, dismissed_at: null })).toBe(false);
    expect(
      isLoginAccountOpen({ is_active: true, dismissed_at: new Date("2026-12-02T07:27:43Z") })
    ).toBe(false);
    expect(isLoginAccountOpen({ is_active: true, dismissed_at: "2026-12-02" })).toBe(false);
  });
});
