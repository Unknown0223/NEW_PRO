import { describe, expect, it } from "vitest";
import {
  excelAlignNumberPrefix,
  majorityExpeditorByClient,
  planConflictingExcelAlignDeletes,
  planOrphanOrderCancels,
  planOrderCommentUpdates,
  planSdExpeditorRemaps,
  shouldKeepOrderComment
} from "../scripts/lib/salesdoc-sd-reconcile.pure";

describe("salesdoc-sd-reconcile.pure", () => {
  it("lists excel align payments that conflict with SD sync", () => {
    expect(
      planConflictingExcelAlignDeletes(
        [
          "sd-namangan-excel-align-a1_5585",
          "f2-d0_10",
          "sd-namangan-align-a1_5585",
          "sd-namangan-excel-align-a1_5585"
        ],
        excelAlignNumberPrefix("namangan")
      )
    ).toEqual(["sd-namangan-excel-align-a1_5585"]);
  });

  it("plans orphan delivered cancels but keeps Qarzdorlik", () => {
    const plan = planOrphanOrderCancels(
      [
        { id: 2, number: "f2-d0_2", clientId: 10, comment: null },
        { id: 1, number: "f2-d0_1", clientId: 9 },
        { id: 3, number: "f2-d0_3", clientId: 11 },
        {
          id: 4,
          number: "f2-d0_4",
          clientId: 12,
          comment: "Qarzdorlik 2025"
        }
      ],
      new Set(["f2-d0_1", "f2-d0_3"])
    );
    expect(plan).toEqual([
      { id: 2, number: "f2-d0_2", clientId: 10, comment: null }
    ]);
  });

  it("votes majority expeditor per client", () => {
    expect(
      majorityExpeditorByClient([
        { clientId: "a1_1", expId: "d0_9" },
        { clientId: "a1_1", expId: "d0_9" },
        { clientId: "a1_1", expId: "d0_8" },
        { clientId: "b2_2", expId: "d0_8" }
      ])
    ).toEqual([
      { clientCode: "a1_1", expSdId: "d0_9" },
      { clientCode: "b2_2", expSdId: "d0_8" }
    ]);
  });

  it("plans expeditor remaps only when changed", () => {
    const plan = planSdExpeditorRemaps(
      [
        { clientCode: "a1_1", expSdId: "d0_9" },
        { clientCode: "b2_2", expSdId: "d0_8" }
      ],
      new Map([
        ["a1_1", [{ id: 100 }]],
        ["b2_2", [{ id: 200 }]]
      ]),
      new Map([
        ["d0_9", 9],
        ["d0_8", 8]
      ]),
      new Map([
        [100, 9],
        [200, null]
      ])
    );
    expect(plan).toEqual([
      {
        clientId: 200,
        clientCode: "b2_2",
        toExpeditorId: 8,
        fromExpeditorId: null
      }
    ]);
  });

  it("keeps Qarzdorlik 2025 order comments", () => {
    expect(shouldKeepOrderComment("Qarzdorlik 2025")).toBe(true);
    expect(
      planOrderCommentUpdates([
        {
          number: "f2-d0_1",
          saComment: "Qarzdorlik 2025",
          sdComment: "Дата заказа"
        },
        { number: "f2-d0_2", saComment: "old", sdComment: "new" },
        { number: "f2-d0_3", saComment: "same", sdComment: "same" }
      ])
    ).toEqual([{ number: "f2-d0_2", comment: "new" }]);
  });
});
