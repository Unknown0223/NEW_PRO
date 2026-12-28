import { describe, expect, it } from "vitest";
import {
  paymentCreatorNamesCompatible,
  resolvePaymentCreatedByName
} from "../src/modules/payments/payment-created-by.pure";

describe("resolvePaymentCreatedByName", () => {
  it("prefers created_by user over source_created_by when names compatible", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: 42,
        userName: "Operator Dilshod",
        userLogin: "op1",
        sourceCreatedBy: "Dilshod"
      })
    ).toBe("Operator Dilshod");
  });

  it("uses SalesDoc source when linked user name conflicts", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: 125,
        userName: "Shaxnoza Saliyeva",
        userLogin: "451252",
        sourceCreatedBy: "Abdulaziz"
      })
    ).toBe("Abdulaziz");
  });

  it("uses login when user name empty", () => {
    expect(
      resolvePaymentCreatedByName({
        createdByUserId: 7,
        userName: "  ",
        userLogin: "kassir",
        sourceCreatedBy: null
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

describe("paymentCreatorNamesCompatible", () => {
  it("treats short/long variants as same person", () => {
    expect(
      paymentCreatorNamesCompatible("Abdulaziz Andijon", "Abdulaziz")
    ).toBe(true);
  });

  it("rejects unrelated names", () => {
    expect(
      paymentCreatorNamesCompatible("Shaxnoza Saliyeva", "Abdulaziz")
    ).toBe(false);
  });
});
