import { describe, expect, it } from "vitest";
import { resolveLedgerPaymentDocNumber } from "../src/modules/clients/client-balance-ledger.doc-number.pure";

describe("resolveLedgerPaymentDocNumber", () => {
  it("shelf return payment: linked order number wins over payment number", () => {
    expect(
      resolveLedgerPaymentDocNumber({
        paymentNumber: "u9_17288",
        linkedOrderNumber: "d0_8470",
        note: "Возврат с полки",
        entryKind: "payment"
      })
    ).toBe("d0_8470");
  });

  it("shelf return without linked order: falls back to payment number", () => {
    expect(
      resolveLedgerPaymentDocNumber({
        paymentNumber: "u9_17288",
        linkedOrderNumber: null,
        note: "Возврат с полки",
        entryKind: "payment"
      })
    ).toBe("u9_17288");
  });

  it("ordinary payment keeps payment number even when order linked", () => {
    expect(
      resolveLedgerPaymentDocNumber({
        paymentNumber: "u9_100",
        linkedOrderNumber: "do_5117",
        note: "Оплата заказа",
        entryKind: "payment"
      })
    ).toBe("u9_100");
  });

  it("refund entry_kind prefers linked order", () => {
    expect(
      resolveLedgerPaymentDocNumber({
        paymentNumber: "r1_9",
        linkedOrderNumber: "d0_1",
        note: null,
        entryKind: "refund"
      })
    ).toBe("d0_1");
  });
});
