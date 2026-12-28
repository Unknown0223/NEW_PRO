/** Pure helpers: to‘lov allocation uchun trade_direction snapshot filtri. */

export type AllocationDirectionClause =
  | { mode: "any" }
  | { mode: "null" }
  | { mode: "id"; id: number };

export function resolveTradeDirectionIdForAgent(
  agent: { trade_direction_id: number | null } | null
): number | null {
  if (agent == null) return null;
  const id = agent.trade_direction_id;
  if (id == null || !Number.isFinite(id) || id < 1) return null;
  return Number(id);
}

/**
 * `undefined` — filtr yo‘q (legacy / explicit order_ids).
 * `null` — faqat snapshot `trade_direction_id IS NULL` (Без направления).
 * `number` — shu id.
 */
export function allocationDirectionClause(
  directionId: number | null | undefined
): AllocationDirectionClause {
  if (directionId === undefined) return { mode: "any" };
  if (directionId == null) return { mode: "null" };
  const id = Number(directionId);
  if (!Number.isFinite(id) || id < 1) return { mode: "null" };
  return { mode: "id", id };
}
