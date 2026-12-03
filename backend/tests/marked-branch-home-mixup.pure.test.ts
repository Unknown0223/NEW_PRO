import { describe, expect, it } from "vitest";
import {
  planMarkedClientHomeRepairs,
  planOrdersAlignToClientWarehouse,
  planVacantAgentRemaps
} from "../scripts/lib/marked-branch-home-mixup.pure";

const HOMES = [
  { warehouseId: 2, region: "ANDIJON VILOYATI", agentPrefixes: ["PMAND", "ANDEX", "ANDSV"] },
  { warehouseId: 3, region: "NAMANGAN VILOYATI", agentPrefixes: ["PMNAM", "NAMEX", "NAMSV"] },
  { warehouseId: 4, region: "QOQON SHAXAR", agentPrefixes: ["PMQQ", "QQEX"] },
  { warehouseId: 1, region: "FARGONA VILOYATI", agentPrefixes: ["PMFAR", "FEREX"] }
];

describe("marked-branch-home-mixup", () => {
  it("repairs PMAND null warehouse and PMQQ wrong warehouse", () => {
    expect(
      planMarkedClientHomeRepairs(
        [
          { id: 1, warehouseId: null, region: null, agentCode: "PMAND002" },
          { id: 2, warehouseId: 2, region: "ANDIJON VILOYATI", agentCode: "PMAND002" },
          { id: 3, warehouseId: 3, region: "QOQON SHAXAR", agentCode: "PMQQ002" }
        ],
        HOMES
      )
    ).toEqual([
      { id: 1, warehouseId: 2, region: "ANDIJON VILOYATI" },
      { id: 3, warehouseId: 4, region: "QOQON SHAXAR" }
    ]);
  });

  it("remaps Qoqon clients from PMNAM007 vacant to PMQQ005", () => {
    expect(
      planVacantAgentRemaps(
        [
          {
            id: 10,
            warehouseId: 4,
            region: "QOQON SHAXAR",
            agentCode: "PMNAM007"
          },
          {
            id: 11,
            warehouseId: 3,
            region: "NAMANGAN VILOYATI",
            agentCode: "PMNAM007"
          }
        ],
        {
          fromAgentCode: "PMNAM007",
          toAgentId: 29,
          homeWarehouseId: 4,
          homeRegion: "QOQON SHAXAR"
        }
      )
    ).toEqual([{ id: 10, toAgentId: 29 }]);
  });

  it("aligns branch-warehouse orders to client warehouse", () => {
    expect(
      planOrdersAlignToClientWarehouse(
        [
          { orderId: 1, orderWh: 2, clientWh: 3 },
          { orderId: 2, orderWh: 22, clientWh: 2 },
          { orderId: 3, orderWh: 4, clientWh: 4 }
        ],
        [2, 3, 4]
      )
    ).toEqual([{ orderId: 1, toWarehouseId: 3 }]);
  });
});
