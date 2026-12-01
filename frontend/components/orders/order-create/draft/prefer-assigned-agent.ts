/** Klient kartasidagi joriy agent — tarixdagi eski agentdan ustun. */

export type PreferAssignedAgentClient = {
  agent_id?: number | null;
  agent_assignments?: Array<{ agent_id?: number | null }>;
};

export function preferAssignedAgentId(
  availableAgentIds: number[],
  client: PreferAssignedAgentClient | null | undefined
): number | null {
  const allow = new Set(
    availableAgentIds.filter((id) => Number.isInteger(id) && id > 0)
  );
  if (allow.size === 0) return null;

  const primary = client?.agent_id;
  if (primary != null && allow.has(primary)) return primary;

  for (const row of client?.agent_assignments ?? []) {
    const id = row.agent_id;
    if (id != null && allow.has(id)) return id;
  }

  if (allow.size === 1) return [...allow][0]!;
  return null;
}
