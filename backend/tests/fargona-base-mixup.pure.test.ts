import { describe, expect, it } from "vitest";
import {
  planFargonaClientHomeRepairs,
  planOrdersMisfiledOnFargonaWarehouse
} from "../scripts/lib/fargona-base-mixup.pure";

describe("fargona-base-mixup", () => {
  it("moves PMFAR clients back to Fargona warehouse and region", () => {
    const plan = planFargonaClientHomeRepairs(
      [
        {
          id: 1,
          warehouseId: 3,
          region: "NAMANGAN VILOYATI",
          agentCode: "PMFAR002"
        },
        {
          id: 2,
          warehouseId: 1,
          region: "FARGONA VILOYATI",
          agentCode: "PMFAR002"
        },
        {
          id: 3,
          warehouseId: 1,
          region: "BUXORO VILOYATI",
          agentCode: "PMFAR002"
        },
        {
          id: 4,
          warehouseId: 2,
          region: "ANDIJON VILOYATI",
          agentCode: "PMAND002"
        }
      ],
      { fargonaWarehouseId: 1, fargonaRegion: "FARGONA VILOYATI" }
    );
    expect(plan).toEqual([
      { id: 1, warehouseId: 1, region: "FARGONA VILOYATI" },
      { id: 3, warehouseId: 1, region: "FARGONA VILOYATI" }
    ]);
  });

  it("lists Xorazm orders wrongly filed on Fargona warehouse", () => {
    expect(
      planOrdersMisfiledOnFargonaWarehouse(
        [
          { orderId: 10, orderWh: 1, clientWh: 7 },
          { orderId: 11, orderWh: 1, clientWh: 1 },
          { orderId: 12, orderWh: 2, clientWh: 7 }
        ],
        1
      )
    ).toEqual([{ orderId: 10, toWarehouseId: 7 }]);
  });
});
