export type WorkplaceAgentInput = {
  cardAgentId: number | null;
  slotAgentId: number | null;
  slotUserId: number | null;
  /** Slot 1 agentida hozir ochiq `slot_user_links` bor (o‘z ish o‘rnida ishlayapti). */
  slotAgentHasOpenSlot?: boolean;
  /** Mijozning eng oxirgi zakazini urgan agent. */
  lastOrderAgentId?: number | null;
};

function positiveId(id: number | null | undefined): number | null {
  if (id == null || !Number.isFinite(id) || id <= 0) return null;
  return id;
}

/**
 * Balansdagi agent: slotdagi joriy xodim, bo‘lmasa slot 1 agenti, bo‘lmasa karta.
 * Slot 1 agenti va slot egasi har xil, ikkalasi ham ishlayotgan bo‘lsa — mijozning
 * oxirgi zakazini urgan agent (import `work_slot_id` ni boshqa odam slotiga bog‘lagan holat).
 * Karta va slot ajralganda qator ham, filtr ham shu id ni oladi.
 */
export function resolveWorkplaceAgentId(input: WorkplaceAgentInput): number | null {
  const slotAgent = positiveId(input.slotAgentId);
  const slotUser = positiveId(input.slotUserId);
  if (
    slotAgent != null &&
    slotUser != null &&
    slotAgent !== slotUser &&
    input.slotAgentHasOpenSlot &&
    positiveId(input.lastOrderAgentId) === slotAgent
  ) {
    return slotAgent;
  }
  return slotUser ?? slotAgent ?? positiveId(input.cardAgentId);
}

export function clientIdsMatchingWorkplace(
  rows: Array<WorkplaceAgentInput & { clientId: number }>,
  selectedAgentIds: number[]
): number[] {
  const want = new Set(
    selectedAgentIds.map((id) => positiveId(id)).filter((id): id is number => id != null)
  );
  if (want.size === 0) return [];
  const out: number[] = [];
  for (const row of rows) {
    const workplaceId = resolveWorkplaceAgentId(row);
    if (workplaceId != null && want.has(workplaceId)) out.push(row.clientId);
  }
  return out;
}

export function agentForBalanceRow<T extends { id: number }>(
  cardAgent: T | null,
  workplaceAgentId: number | null,
  workplaceAgents: ReadonlyMap<number, T>
): T | null {
  const workplaceId = positiveId(workplaceAgentId);
  if (workplaceId == null) return cardAgent;
  if (cardAgent?.id === workplaceId) return cardAgent;
  return workplaceAgents.get(workplaceId) ?? cardAgent;
}
