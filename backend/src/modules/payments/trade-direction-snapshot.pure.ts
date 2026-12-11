/** Pure: create paytida trade_direction snapshot majburiyati / order default. */

export function requireTradeDirectionId(
  value: number | null | undefined
): number | null {
  if (value === undefined) {
    throw new Error("TradeDirectionRequired");
  }
  if (value === null) return null;
  const id = Number(value);
  if (!Number.isFinite(id) || id < 1) {
    throw new Error("TradeDirectionRequired");
  }
  return id;
}

/** Tenant ichida yo‘nalish borligini tekshirish (id berilganda). */
export function assertTradeDirectionOwnedByTenant(
  row: { id: number } | null | undefined,
  expectedId: number
): void {
  if (!row || row.id !== expectedId) {
    throw new Error("BadTradeDirection");
  }
}

export function resolveOrderTradeDirectionId(args: {
  explicit?: number | null;
  slotDirectionId?: number | null;
  agentDirectionId?: number | null;
}): number | null {
  if (args.explicit !== undefined) {
    if (args.explicit === null) return null;
    const id = Number(args.explicit);
    if (Number.isFinite(id) && id >= 1) return id;
    return null;
  }
  const slot = args.slotDirectionId;
  if (slot != null && Number.isFinite(slot) && slot >= 1) return Number(slot);
  const agent = args.agentDirectionId;
  if (agent != null && Number.isFinite(agent) && agent >= 1) return Number(agent);
  return null;
}
