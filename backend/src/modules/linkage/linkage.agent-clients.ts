/** Agent scope: birlamchi + slot + tarixdagi mijozlar (resolveByClient simmetriyasi). */

export function mergeAgentClientIds(parts: {
  primaryClientIds: number[];
  assignmentClientIds: number[];
  orderHistoryClientIds: number[];
}): Set<number> {
  const out = new Set<number>();
  for (const id of [
    ...parts.primaryClientIds,
    ...parts.assignmentClientIds,
    ...parts.orderHistoryClientIds
  ]) {
    if (Number.isInteger(id) && id > 0) out.add(id);
  }
  return out;
}
