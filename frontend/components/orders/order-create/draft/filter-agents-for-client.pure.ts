/** Klient kartasidagi agent_assignments — kaskad: faqat bog‘langan agentlar. */

export type ClientAgentScope = {
  agent_id?: number | null;
  agent_assignments?: Array<{ agent_id?: number | null }>;
};

/** Tanlangan klient bo‘yicha ruxsat etilgan agent id lar. Klient yo‘q → null (filtr yo‘q). */
export function clientAssignedAgentIds(
  client: ClientAgentScope | null | undefined
): number[] | null {
  if (!client) return null;
  const ids = new Set<number>();
  if (client.agent_id != null && client.agent_id > 0) ids.add(client.agent_id);
  for (const row of client.agent_assignments ?? []) {
    if (row.agent_id != null && row.agent_id > 0) ids.add(row.agent_id);
  }
  return Array.from(ids);
}

/**
 * Klient tanlanganda: faqat kartadagi agentlar.
 * Klientda agent yo‘q → bo‘sh ro‘yxat (barcha agentlarni ko‘rsatmaslik).
 * Klient tanlanmagan → filtr yo‘q.
 */
export function filterAgentsForClient<T extends { id: number }>(
  agents: T[],
  client: ClientAgentScope | null | undefined
): T[] {
  const allowed = clientAssignedAgentIds(client);
  if (allowed == null) return agents;
  if (allowed.length === 0) return [];
  const set = new Set(allowed);
  return agents.filter((a) => set.has(a.id));
}
