/** Klient «Направление» dagi dostavchik — uslova/avto-tanlovdan oldin. */

export type PreferAssignedExpeditorClient = {
  agent_id?: number | null;
  agent_assignments?: Array<{
    agent_id?: number | null;
    expeditor_user_id?: number | null;
    slot?: number | null;
  }>;
};

export function preferAssignedExpeditorId(
  availableExpeditorIds: number[],
  client: PreferAssignedExpeditorClient | null | undefined,
  orderAgentId: number | null
): number | null {
  const allow = new Set(
    availableExpeditorIds.filter((id) => Number.isInteger(id) && id > 0)
  );
  if (allow.size === 0) return null;

  const rows = (client?.agent_assignments ?? [])
    .map((r, i) => ({
      slot: typeof r.slot === "number" ? r.slot : i + 1,
      agent_id: r.agent_id ?? null,
      expeditor_user_id: r.expeditor_user_id ?? null
    }))
    .filter((r) => r.expeditor_user_id != null && allow.has(r.expeditor_user_id))
    .sort((a, b) => a.slot - b.slot);

  if (rows.length === 0) {
    if (allow.size === 1) return [...allow][0]!;
    return null;
  }

  if (orderAgentId != null) {
    const match = rows.find((r) => r.agent_id === orderAgentId);
    if (match?.expeditor_user_id != null) return match.expeditor_user_id;
  }

  return rows[0]!.expeditor_user_id!;
}
