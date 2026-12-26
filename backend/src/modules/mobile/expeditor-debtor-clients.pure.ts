/** Dastavchik qarzdorlari: o‘z zakazi va mijoz kartasidagi bog‘lanish. */
export function mergeExpeditorClientIds(orderClientIds: number[], linkedClientIds: number[]): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const raw of [...orderClientIds, ...linkedClientIds]) {
    const id = Math.floor(Number(raw));
    if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}
