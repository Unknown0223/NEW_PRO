import { describe, expect, it } from "vitest";
import { resolveSalesDocPaymentCreatorFields } from "../src/modules/payments/salesdoc-payment-creator.pure";

describe("resolveSalesDocPaymentCreatorFields", () => {
  const nameBySdId = new Map([
    ["d0_67", "Admin"],
    ["d0_3", "Yo'ldoshev Abdulaziz"]
  ]);
  const userIdBySdId = new Map([
    ["d0_67", 1],
    ["d0_3", 100]
  ]);

  it("maps operator create_by and agent separately", () => {
    expect(
      resolveSalesDocPaymentCreatorFields({
        createBySdId: "d0_67",
        agentSdId: "d0_3",
        nameBySdId,
        userIdBySdId
      })
    ).toEqual({
      source_created_by: "Admin",
      created_by_user_id: 1,
      ledger_agent_id: 100
    });
  });

  it("when agent created, creator user id is the agent", () => {
    expect(
      resolveSalesDocPaymentCreatorFields({
        createBySdId: "d0_3",
        agentSdId: "d0_3",
        nameBySdId,
        userIdBySdId
      })
    ).toEqual({
      source_created_by: "Yo'ldoshev Abdulaziz",
      created_by_user_id: 100,
      ledger_agent_id: 100
    });
  });

  it("keeps source name when user id missing", () => {
    expect(
      resolveSalesDocPaymentCreatorFields({
        createBySdId: "d0_67",
        agentSdId: "d0_99",
        nameBySdId,
        userIdBySdId: new Map()
      })
    ).toEqual({
      source_created_by: "Admin",
      created_by_user_id: null,
      ledger_agent_id: null
    });
  });
});
