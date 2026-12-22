export type TeamMissingField = "agent" | "expeditor" | "weekdays";

export type TeamSlotCheckInput = {
  agentId: string;
  expeditorUserId: string;
  weekdays: number[];
};

export type UnmarkedTeamIssue = {
  clientId: number;
  clientName: string;
  teamIdx: number;
  directionTitle: string;
  missing: TeamMissingField[];
};

export const TEAM_MISSING_LABELS: Record<TeamMissingField, string> = {
  agent: "Агент",
  expeditor: "Доставщик",
  weekdays: "Дни визита"
};

export function unmarkedCellKey(
  clientId: number,
  teamIdx: number,
  field: TeamMissingField
): string {
  return `${clientId}:${teamIdx}:${field}`;
}

/**
 * Guruh obrabotkasida («Команда») belgilanmay qolgan kataklarni topadi.
 * 1-yo'nalish (teamIdx === 0) har doim tekshiriladi; qo'shimcha yo'nalishlar faqat
 * qisman to'ldirilgan bo'lsa (kamida bitta maydoni belgilangan bo'lsa) tekshiriladi.
 */
export function findUnmarkedTeamIssues(args: {
  clients: ReadonlyArray<{ id: number; name: string; slots: readonly TeamSlotCheckInput[] }>;
  teamCount: number;
  directionTitle: (teamIdx: number) => string;
}): { issues: UnmarkedTeamIssue[]; cellKeys: Set<string> } {
  const issues: UnmarkedTeamIssue[] = [];
  const cellKeys = new Set<string>();

  for (const c of args.clients) {
    for (let teamIdx = 0; teamIdx < args.teamCount; teamIdx += 1) {
      const s = c.slots[teamIdx] ?? { agentId: "", expeditorUserId: "", weekdays: [] };
      const anyFilled = Boolean(s.agentId || s.expeditorUserId || s.weekdays.length > 0);
      if (teamIdx > 0 && !anyFilled) continue;

      const missing: TeamMissingField[] = [];
      if (!s.agentId) missing.push("agent");
      if (!s.expeditorUserId) missing.push("expeditor");
      if (s.weekdays.length === 0) missing.push("weekdays");
      if (missing.length === 0) continue;

      for (const f of missing) cellKeys.add(unmarkedCellKey(c.id, teamIdx, f));
      issues.push({
        clientId: c.id,
        clientName: c.name,
        teamIdx,
        directionTitle: args.directionTitle(teamIdx),
        missing
      });
    }
  }

  return { issues, cellKeys };
}
