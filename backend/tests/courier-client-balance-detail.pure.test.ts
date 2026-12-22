import { describe, expect, it } from "vitest";
import {
  courierShownClientBalance,
  sharesOfBalance
} from "../src/modules/mobile/courier-client-balance-detail.pure";

describe("dastavchi qarzdorlik — tashqi va ichki summa", () => {
  it("ichki umumiy balans kartadagi client_balances bilan bir xil", () => {
    const card = -3_203_700;
    const ledgerNet = -3_245_700;
    expect(courierShownClientBalance(card)).toBe(card);
    expect(courierShownClientBalance(card)).not.toBe(ledgerNet);
  });

  it("agent ulushlari kartadagi summaga yig‘iladi", () => {
    const card = -3_203_700;
    const shares = sharesOfBalance(card, [
      { agentKey: 1, sum: 2_748_542 },
      { agentKey: 2, sum: 497_158 }
    ]);
    const sum = [...shares.values()].reduce((a, b) => a + b, 0);
    expect(Math.round(sum)).toBe(card);
  });
});
