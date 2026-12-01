import { describe, expect, it } from "vitest";
import { resolvePaymentCreatedByName } from "../src/modules/payments/payment-created-by.pure";

describe("resolvePaymentCreatedByName", () => {
  it("prefers created_by user over source_created_by and never uses agent", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: 42,
        userName: "Operator Dilshod",
        userLogin: "op1",
        sourceCreatedBy: "Agent Aziza"
      })
    ).toBe("Operator Dilshod");
  });

  it("uses login when user name empty", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: 7,
        userName: "  ",
        userLogin: "kassir",
        sourceCreatedBy: "Someone"
      })
    ).toBe("kassir");
  });

  it("falls back to source only when no created_by_user_id", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: null,
        userName: "Ignored",
        sourceCreatedBy: "SalesDoc Import"
      })
    ).toBe("SalesDoc Import");
  });

  it("returns null when neither user nor source", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: null,
        sourceCreatedBy: null
      })
    ).toBeNull();
  });
});
