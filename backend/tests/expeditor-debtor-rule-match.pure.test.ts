import { describe, expect, it } from "vitest";
import { pickExpeditorAssignmentRules } from "../src/modules/orders/expeditor-auto-assign";
import {
  clientHasNamedExpeditor,
  clientMatchesExpeditorDebtRules,
  selectExpeditorRuleDebtClientIds,
  winningExpeditorIdForDebtRules,
  type ExpeditorDebtRuleClient
} from "../src/modules/mobile/expeditor-debtor-rule-match.pure";

const fullClient: ExpeditorDebtRuleClient = {
  priceType: "retail",
  warehouseId: 8,
  territory: {
    region: "Andijon",
    city: null,
    district: null,
    zone: null,
    neighborhood: null,
    address: null
  },
  agents: [{ id: 5, tradeDirection: "POMPI" }],
  visitWeekdays: [1, 3]
};

describe("clientMatchesExpeditorDebtRules", () => {
  it("matches a full client against a full rule", () => {
    expect(
      clientMatchesExpeditorDebtRules(
        {
          price_types: ["retail"],
          warehouse_ids: [8],
          territories: ["andijon"],
          agent_ids: [5],
          trade_directions: ["POMPI"],
          weekdays: [1, 3]
        },
        fullClient
      )
    ).toBe(true);
  });

  it("empty rules match nobody", () => {
    expect(clientMatchesExpeditorDebtRules({}, fullClient)).toBe(false);
  });

  it("empty blocks are ignored", () => {
    expect(clientMatchesExpeditorDebtRules({ territories: ["andijon"] }, fullClient)).toBe(true);
  });

  it("missing price type fails a filled price block", () => {
    expect(
      clientMatchesExpeditorDebtRules(
        { price_types: ["retail"] },
        { ...fullClient, priceType: null }
      )
    ).toBe(false);
  });

  it("direction is read from the agent that matched", () => {
    const multi: ExpeditorDebtRuleClient = {
      ...fullClient,
      agents: [
        { id: 5, tradeDirection: "JENSKIY" },
        { id: 9, tradeDirection: "POMPI" }
      ]
    };
    expect(
      clientMatchesExpeditorDebtRules(
        { agent_ids: [5], trade_directions: ["POMPI"] },
        multi
      )
    ).toBe(false);
    expect(clientMatchesExpeditorDebtRules({ trade_directions: ["POMPI"] }, multi)).toBe(true);
  });

  it("visit weekdays gate the list", () => {
    expect(clientMatchesExpeditorDebtRules({ weekdays: [6] }, fullClient)).toBe(false);
    expect(clientMatchesExpeditorDebtRules({ weekdays: [1] }, fullClient)).toBe(true);
  });

  it("all filled blocks must pass", () => {
    expect(
      clientMatchesExpeditorDebtRules(
        {
          price_types: ["retail"],
          warehouse_ids: [8],
          territories: ["qoqon"],
          agent_ids: [5],
          trade_directions: ["POMPI"],
          weekdays: [1]
        },
        fullClient
      )
    ).toBe(false);
  });

  it("slot rules override the user copy", () => {
    const client = { ...fullClient, id: 41 };
    const slotWins = pickExpeditorAssignmentRules(
      { territories: ["qoqon"] },
      { territories: ["andijon"] }
    );
    expect(selectExpeditorRuleDebtClientIds(slotWins, [client])).toEqual([]);
    const userWins = pickExpeditorAssignmentRules({}, { territories: ["andijon"] });
    expect(selectExpeditorRuleDebtClientIds(userWins, [client])).toEqual([41]);
  });

  it("any selected value in a block is enough", () => {
    const rules = {
      price_types: ["opt", "retail"],
      territories: ["qoqon", "andijon"],
      agent_ids: [9, 5],
      warehouse_ids: [1, 8],
      trade_directions: ["JENSKIY", "POMPI"],
      weekdays: [2, 3]
    };
    expect(clientMatchesExpeditorDebtRules(rules, fullClient)).toBe(true);
    expect(
      clientMatchesExpeditorDebtRules(rules, {
        ...fullClient,
        territory: { ...fullClient.territory, region: "Namangan" }
      })
    ).toBe(false);
  });

  it("more filled blocks win a shared client", () => {
    const client: ExpeditorDebtRuleClient = {
      priceType: "retail",
      warehouseId: null,
      territory: {
        region: "Andijon",
        city: null,
        district: null,
        zone: null,
        neighborhood: null,
        address: null
      },
      agents: [],
      visitWeekdays: []
    };
    expect(
      winningExpeditorIdForDebtRules(client, [
        { expeditorUserId: 7, eligible: true, rules: { territories: ["andijon"] } },
        {
          expeditorUserId: 20,
          eligible: true,
          rules: { territories: ["andijon"], price_types: ["retail"] }
        }
      ])
    ).toBe(20);
    expect(
      winningExpeditorIdForDebtRules(client, [
        { expeditorUserId: 7, eligible: true, rules: { territories: ["andijon"] } },
        { expeditorUserId: 20, eligible: true, rules: { territories: ["andijon"] } }
      ])
    ).toBe(7);
    expect(
      winningExpeditorIdForDebtRules(client, [
        { expeditorUserId: 7, eligible: false, rules: { territories: ["andijon"] } },
        {
          expeditorUserId: 20,
          eligible: true,
          rules: { territories: ["andijon"], price_types: ["retail"] }
        }
      ])
    ).toBe(20);
    expect(
      winningExpeditorIdForDebtRules(client, [
        {
          expeditorUserId: 7,
          eligible: true,
          rules: { territories: ["andijon"], price_types: ["retail"] }
        },
        {
          expeditorUserId: 20,
          eligible: true,
          rules: { territories: ["andijon"], price_types: ["opt"] }
        }
      ])
    ).toBe(7);
  });

  it("named card expeditor blocks the rule contest", () => {
    expect(clientHasNamedExpeditor([null, 4])).toBe(true);
    expect(clientHasNamedExpeditor([null, 0])).toBe(false);
    expect(clientHasNamedExpeditor([])).toBe(false);
  });
});
