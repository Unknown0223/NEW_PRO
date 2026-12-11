function trimLabel(value: string | null | undefined): string | null {
  const t = value?.trim();
  return t ? t : null;
}

/**
 * SalesDoc kassa qatori → to‘lov yaratuvchi/agent maydonlari.
 * Agent yaratgan bo‘lsa created_by_user_id agent bo‘ladi; operator bo‘lsa — operator.
 */
export function resolveSalesDocPaymentCreatorFields(opts: {
  createBySdId?: string | null;
  agentSdId?: string | null;
  nameBySdId: Map<string, string>;
  userIdBySdId: Map<string, number>;
}): {
  source_created_by: string | null;
  created_by_user_id: number | null;
  ledger_agent_id: number | null;
} {
  const createKey = trimLabel(opts.createBySdId)?.toLowerCase() ?? null;
  const agentKey = trimLabel(opts.agentSdId)?.toLowerCase() ?? null;
  const nameOf = (key: string | null) => {
    if (!key) return null;
    return (
      trimLabel(opts.nameBySdId.get(key)) ||
      trimLabel(opts.nameBySdId.get(key.toUpperCase())) ||
      [...opts.nameBySdId.entries()].find(([k]) => k.toLowerCase() === key)?.[1]?.trim() ||
      null
    );
  };
  const idOf = (key: string | null) => {
    if (!key) return null;
    return opts.userIdBySdId.get(key) ?? opts.userIdBySdId.get(key.toUpperCase()) ?? null;
  };
  const creatorName = nameOf(createKey);
  const creatorUserId = idOf(createKey);
  const agentUserId = idOf(agentKey);
  return {
    source_created_by: creatorName,
    created_by_user_id:
      creatorUserId != null && Number.isFinite(creatorUserId) && creatorUserId > 0
        ? creatorUserId
        : null,
    ledger_agent_id:
      agentUserId != null && Number.isFinite(agentUserId) && agentUserId > 0 ? agentUserId : null
  };
}
