import { describe, expect, it } from "vitest";
import {
  findUnmarkedTeamIssues,
  unmarkedCellKey
} from "@/lib/group-processing-team-validation.pure";

describe("findUnmarkedTeamIssues", () => {
  const dir = (i: number) => `Направление ${i + 1}`;

  it("to'liq to'ldirilgan 1-yo'nalishda xatolik yo'q", () => {
    const res = findUnmarkedTeamIssues({
      clients: [
        {
          id: 10,
          name: "Dokon A",
          slots: [{ agentId: "1", expeditorUserId: "2", weekdays: [1, 3] }]
        }
      ],
      teamCount: 1,
      directionTitle: dir
    });
    expect(res.issues).toEqual([]);
    expect(res.cellKeys.size).toBe(0);
  });

  it("bo'sh 1-yo'nalishda 3 ta maydon ham belgilanadi", () => {
    const res = findUnmarkedTeamIssues({
      clients: [
        {
          id: 10,
          name: "Dokon A",
          slots: [{ agentId: "", expeditorUserId: "", weekdays: [] }]
        }
      ],
      teamCount: 1,
      directionTitle: dir
    });
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0]?.missing).toEqual(["agent", "expeditor", "weekdays"]);
    expect(res.cellKeys.has(unmarkedCellKey(10, 0, "agent"))).toBe(true);
    expect(res.cellKeys.has(unmarkedCellKey(10, 0, "expeditor"))).toBe(true);
    expect(res.cellKeys.has(unmarkedCellKey(10, 0, "weekdays"))).toBe(true);
  });

  it("bo'sh 2-yo'nalish e'tiborga olinmaydi, qisman to'ldirilgani belgilanadi", () => {
    const res = findUnmarkedTeamIssues({
      clients: [
        {
          id: 11,
          name: "Dokon B",
          slots: [
            { agentId: "1", expeditorUserId: "2", weekdays: [1] },
            { agentId: "", expeditorUserId: "", weekdays: [] }
          ]
        },
        {
          id: 12,
          name: "Dokon C",
          slots: [
            { agentId: "1", expeditorUserId: "2", weekdays: [1] },
            { agentId: "5", expeditorUserId: "", weekdays: [] }
          ]
        }
      ],
      teamCount: 2,
      directionTitle: dir
    });
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0]).toMatchObject({
      clientId: 12,
      teamIdx: 1,
      missing: ["expeditor", "weekdays"]
    });
  });
});
