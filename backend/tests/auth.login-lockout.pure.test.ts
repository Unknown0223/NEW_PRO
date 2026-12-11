import { describe, expect, it } from "vitest";
import {
  accountLockedErrorCode,
  decideLoginLockout,
  formatLoginLockoutMessageRu,
  loginLockFieldsForApi,
  nextLockedUntilMs,
  parseAccountLockedErrorCode,
  resetLockoutFields
} from "../src/modules/auth/login-lockout.pure";
import {
  isPasswordAllowed,
  passwordPolicyError,
  PASSWORD_MIN_LEN
} from "../src/modules/auth/password-policy.pure";

describe("decideLoginLockout", () => {
  it("allows when not locked", () => {
    expect(decideLoginLockout({ nowMs: 1000, lockedUntilMs: null })).toEqual({ action: "allow" });
    expect(decideLoginLockout({ nowMs: 1000, lockedUntilMs: 500 })).toEqual({ action: "allow" });
  });

  it("rejects while locked", () => {
    expect(decideLoginLockout({ nowMs: 1000, lockedUntilMs: 1500 })).toEqual({
      action: "reject_locked",
      retryAfterMs: 500
    });
  });
});

describe("nextLockedUntilMs", () => {
  it("stays unlocked for early failures", () => {
    expect(nextLockedUntilMs(1, 10_000)).toBeNull();
    expect(nextLockedUntilMs(2, 10_000)).toBeNull();
    expect(nextLockedUntilMs(3, 10_000)).toBe(40_000);
  });

  it("caps at longest delay", () => {
    expect(nextLockedUntilMs(99, 0)).toBe(3_600_000);
  });
});

describe("resetLockoutFields", () => {
  it("clears counters", () => {
    expect(resetLockoutFields()).toEqual({ failed_login_count: 0, locked_until: null });
  });
});

describe("loginLockFieldsForApi", () => {
  it("marks active lock with iso until", () => {
    expect(
      loginLockFieldsForApi({
        failedLoginCount: 6,
        lockedUntil: new Date("2026-12-05T12:00:00.000Z"),
        nowMs: Date.parse("2026-12-05T11:59:00.000Z")
      })
    ).toEqual({
      failed_login_count: 6,
      locked_until: "2026-12-05T12:00:00.000Z",
      login_locked: true
    });
  });

  it("clears expired lock flag", () => {
    expect(
      loginLockFieldsForApi({
        failedLoginCount: 4,
        lockedUntil: new Date("2026-12-05T10:00:00.000Z"),
        nowMs: Date.parse("2026-12-05T11:00:00.000Z")
      }).login_locked
    ).toBe(false);
  });
});

describe("accountLockedErrorCode / formatLoginLockoutMessageRu", () => {
  it("round-trips retry ms in error code", () => {
    expect(parseAccountLockedErrorCode(accountLockedErrorCode(90_500))).toBe(90_500);
    expect(parseAccountLockedErrorCode("ACCOUNT_LOCKED")).toBeNull();
  });

  it("formats remaining wait in Russian", () => {
    expect(formatLoginLockoutMessageRu(45_000)).toBe(
      "Слишком много неудачных попыток. Повторите через 45 с."
    );
    expect(formatLoginLockoutMessageRu(125_000)).toBe(
      "Слишком много неудачных попыток. Повторите через 2 мин 5 с."
    );
    expect(formatLoginLockoutMessageRu(3_600_000)).toBe(
      "Слишком много неудачных попыток. Повторите через 1 ч."
    );
  });
});

describe("password policy", () => {
  it(`requires min ${PASSWORD_MIN_LEN} with letter and digit`, () => {
    expect(passwordPolicyError("short1")).toBe("TOO_SHORT");
    expect(passwordPolicyError("password")).toBe("TOO_WEAK");
    expect(passwordPolicyError("12345678")).toBe("TOO_WEAK");
    expect(isPasswordAllowed("Parol123!")).toBe(true);
  });
});
