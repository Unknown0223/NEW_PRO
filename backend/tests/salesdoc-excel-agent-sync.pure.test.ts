import { describe, expect, it } from "vitest";
import {
  buildAgentCodeToUserId,
  planExcelAgentRemaps,
  primaryExcelAgentCode
} from "../scripts/lib/salesdoc-excel-agent-sync.pure";

describe("salesdoc-excel-agent-sync.pure", () => {
  it("picks first agent code and aliases namangan", () => {
    expect(primaryExcelAgentCode("PMNAM003,PMNAM008")).toBe("PMNAM003");
    expect(primaryExcelAgentCode("PMNAM008")).toBe("PMNAM007");
  });

  it("maps agent codes preferring active users", () => {
    const m = buildAgentCodeToUserId([
      { id: 1, code: "PMAND007", is_active: false },
      { id: 2, code: "PMAND007", is_active: true }
    ]);
    expect(m.get("PMAND007")).toBe(2);
  });

  it("plans remaps only when agent differs", () => {
    const plan = planExcelAgentRemaps(
      [
        { code: "a1", agentCode: "PMAND007" },
        { code: "a2", agentCode: "PMAND007" },
        { code: "a3", agentCode: "" }
      ],
      new Map([
        ["a1", { id: 10, agentId: 9 }],
        ["a2", { id: 11, agentId: 2 }],
        ["a3", { id: 12, agentId: null }]
      ]),
      new Map([["PMAND007", 2]])
    );
    expect(plan).toEqual([
      { clientId: 10, clientCode: "a1", fromAgentId: 9, toAgentId: 2 }
    ]);
  });

  it("keeps first excel agent when client code is duplicated", () => {
    const plan = planExcelAgentRemaps(
      [
        { code: "u7_1196", agentCode: "PMAND008" },
        { code: "u7_1196", agentCode: "PMNAM002" }
      ],
      new Map([["u7_1196", { id: 99, agentId: 16 }]]),
      new Map([
        ["PMAND008", 11],
        ["PMNAM002", 16]
      ])
    );
    expect(plan).toEqual([
      {
        clientId: 99,
        clientCode: "u7_1196",
        fromAgentId: 16,
        toAgentId: 11
      }
    ]);
  });

  it("remaps every active client sharing the same code", () => {
    const plan = planExcelAgentRemaps(
      [{ code: "u7_1196", agentCode: "PMAND008" }],
      new Map([
        [
          "u7_1196",
          [
            { id: 86954, agentId: 16 },
            { id: 64438, agentId: 11 }
          ]
        ]
      ]),
      new Map([["PMAND008", 11]])
    );
    expect(plan).toEqual([
      {
        clientId: 86954,
        clientCode: "u7_1196",
        fromAgentId: 16,
        toAgentId: 11
      }
    ]);
  });
});
