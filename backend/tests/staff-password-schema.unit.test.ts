import { describe, expect, it } from "vitest";
import {
  createBodySchema,
  patchStaffMutableBody
} from "../src/modules/staff/staff.route.schemas.forms";
import {
  createOperatorBodySchema,
  createSkladchikBodySchema,
  patchOperatorBody,
  patchSkladchikBody
} from "../src/modules/staff/staff.route.schemas.parsers";
import { STAFF_PASSWORD_POLICY_MESSAGE } from "../src/modules/auth/password-policy.schema";

/**
 * Regress: PATCH /api/:slug/operators/:id {password:"12345678"} — Zod min(8) o‘tardi,
 * keyin service `assertPasswordPolicy` (harf+raqam) «BadPassword» 400 xabarsiz qaytarardi.
 * Endi siyosat Zod darajasida: `details.fieldErrors.password` bilan aniq xabar.
 */
function passwordIssue(r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return r.error?.issues.find((i) => i.path[0] === "password");
}

describe("staff password schemas enforce policy (letter + digit, min 8)", () => {
  const weak = ["12345678", "abcdefgh", "ааааббббб"];

  it.each(weak)("patchOperatorBody rejects %s with field message", (password) => {
    const r = patchOperatorBody.safeParse({ password });
    expect(r.success).toBe(false);
    expect(passwordIssue(r)?.message).toBe(STAFF_PASSWORD_POLICY_MESSAGE);
  });

  it("patchOperatorBody accepts letter+digit password", () => {
    expect(patchOperatorBody.safeParse({ password: "abcd1234" }).success).toBe(true);
    expect(patchOperatorBody.safeParse({ password: "Пароль2026" }).success).toBe(true);
  });

  it("patchOperatorBody still rejects too short", () => {
    const r = patchOperatorBody.safeParse({ password: "ab1" });
    expect(r.success).toBe(false);
    expect(passwordIssue(r)?.message).toBe(STAFF_PASSWORD_POLICY_MESSAGE);
  });

  it("create/patch for other roles share the same policy", () => {
    const base = { first_name: "A", login: "a1" };
    expect(createOperatorBodySchema.safeParse({ ...base, password: "12345678" }).success).toBe(false);
    expect(createSkladchikBodySchema.safeParse({ ...base, password: "12345678" }).success).toBe(false);
    expect(patchSkladchikBody.safeParse({ password: "12345678" }).success).toBe(false);
    expect(createBodySchema.safeParse({ ...base, password: "12345678" }).success).toBe(false);
    expect(patchStaffMutableBody.safeParse({ password: "12345678" }).success).toBe(false);
    expect(patchStaffMutableBody.safeParse({ password: "abcd1234" }).success).toBe(true);
  });
});
