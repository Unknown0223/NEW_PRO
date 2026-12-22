/** Filial nomlarini birlashtiradi. Bir xil nomning birinchi yozuvi qoladi. */
export function unionBranchKeys(existing: readonly string[], add: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...existing, ...add]) {
    const name = raw.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}
