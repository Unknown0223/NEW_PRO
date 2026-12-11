import { describe, expect, it } from "vitest";
import {
  buildClientAgentCodeMap,
  mapSdClientBalanceRows,
  normalizeBranchAgentCode
} from "../scripts/lib/salesdoc-branch-balance-sync.pure";

describe("salesdoc-branch-balance-sync.pure", () => {
  it("aliases namangan agent codes", () => {
    expect(normalizeBranchAgentCode("pmnm002")).toBe("PMNAM002");
    expect(normalizeBranchAgentCode("PMQQ003")).toBe("PMQQ003");
  });

  it("keeps full Andijon PMAND codes without alias rewrite", () => {
    const agents = buildClientAgentCodeMap(
      [
        ["a0_1035", "PMAND003"],
        ["i7_718", "pmand009"]
      ],
      0,
      1,
      {}
    );
    expect(agents.get("a0_1035")).toBe("PMAND003");
    expect(agents.get("i7_718")).toBe("PMAND009");
  });

  it("maps balances with first agent per code", () => {
    const agents = buildClientAgentCodeMap(
      [
        ["a1", "PMNM002"],
        ["a1", "PMQQ001"],
        ["b2", "PMQQ003"]
      ],
      0,
      1
    );
    expect(agents.get("a1")).toBe("PMNAM002");
    const rows = mapSdClientBalanceRows(
      [
        { id: "a1", balance: -100.4 },
        { id: "a1", balance: 0 },
        { id: "b2", balance: 50 }
      ],
      agents
    );
    expect(rows).toEqual([
      { code: "a1", sd: -100.4, agentCode: "PMNAM002" },
      { code: "b2", sd: 50, agentCode: "PMQQ003" }
    ]);
  });
});
